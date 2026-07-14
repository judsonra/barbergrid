import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  IAvailabilityResponse,
  IAvailabilityWindow,
  ISlot,
  ISlotsResponse,
} from '@barbershop/contracts';
import { AppointmentStatus, ResourceStatus } from '../../generated/prisma/enums';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { IInterval, subtractBusy } from '../../shared/time/interval.util';
import {
  minutesFromDbTime,
  weekdayInZone,
  zonedWallTimeToUtc,
} from '../../shared/time/timezone.util';

/** Estados de agendamento que ocupam o horário da agenda. */
const BUSY_STATUSES = [
  AppointmentStatus.SCHEDULED,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.IN_PROGRESS,
];

@Injectable()
export class AvailabilityService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly configService: ConfigService,
  ) {}

  get timeZone(): string {
    return this.configService.get<string>('TZ', 'America/Sao_Paulo');
  }

  /**
   * Janelas livres de uma agenda numa data: escala do dia (por profissional)
   * menos bloqueios e agendamentos ativos. Instantes retornados em UTC.
   */
  async forDate(operationalScheduleId: string, dateISO: string): Promise<IAvailabilityResponse> {
    return this.compute(operationalScheduleId, dateISO, true);
  }

  /**
   * Horários candidatos para agendar um serviço numa data: divide as janelas
   * livres em slots que comportam a duração do serviço, avançando por
   * `granularityMinutes` (padrão: a própria duração).
   */
  async slots(
    operationalScheduleId: string,
    serviceId: string,
    dateISO: string,
    granularityMinutes?: number,
  ): Promise<ISlotsResponse> {
    const service = await this.prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) {
      throw new NotFoundException('Service not found');
    }

    const availability = await this.compute(operationalScheduleId, dateISO, true);
    const durationMs = service.durationMinutes * 60_000;
    const stepMs = (granularityMinutes ?? service.durationMinutes) * 60_000;

    const slots: ISlot[] = [];
    for (const window of availability.windows) {
      const windowStart = new Date(window.startAt).getTime();
      const windowEnd = new Date(window.endAt).getTime();
      for (let start = windowStart; start + durationMs <= windowEnd; start += stepMs) {
        slots.push({
          startAt: new Date(start).toISOString(),
          endAt: new Date(start + durationMs).toISOString(),
          professionalId: window.professionalId,
          professionalName: window.professionalName,
        });
      }
    }
    slots.sort((a, b) => a.startAt.localeCompare(b.startAt));

    return {
      operationalScheduleId,
      serviceId,
      date: dateISO,
      timeZone: this.timeZone,
      slots,
    };
  }

  /**
   * Janelas de trabalho (escala menos bloqueios), sem subtrair agendamentos.
   * Usado para validar reservas: o conflito com outro agendamento é tratado
   * separadamente (lock transacional), retornando 409 em vez de "indisponível".
   */
  async workingWindows(
    operationalScheduleId: string,
    dateISO: string,
  ): Promise<IAvailabilityWindow[]> {
    const response = await this.compute(operationalScheduleId, dateISO, false);
    return response.windows;
  }

  private async compute(
    operationalScheduleId: string,
    dateISO: string,
    subtractAppointments: boolean,
  ): Promise<IAvailabilityResponse> {
    const schedule = await this.prisma.operationalSchedule.findUnique({
      where: { id: operationalScheduleId },
    });
    if (!schedule) {
      throw new NotFoundException('Operational schedule not found');
    }

    const timeZone = this.timeZone;
    const weekday = weekdayInZone(dateISO, timeZone);
    const dayStart = zonedWallTimeToUtc(dateISO, 0, timeZone);
    const dayEnd = zonedWallTimeToUtc(dateISO, 24 * 60, timeZone);

    const assignments = await this.prisma.operationalScheduleProfessional.findMany({
      where: {
        operationalScheduleId,
        status: ResourceStatus.ACTIVE,
        weekday,
      },
      include: { professional: { select: { name: true } } },
    });

    const [blocks, appointments] = await Promise.all([
      this.prisma.scheduleBlock.findMany({
        where: { operationalScheduleId, startAt: { lt: dayEnd }, endAt: { gt: dayStart } },
      }),
      subtractAppointments
        ? this.prisma.appointment.findMany({
            where: {
              operationalScheduleId,
              status: { in: BUSY_STATUSES },
              startAt: { lt: dayEnd },
              endAt: { gt: dayStart },
            },
          })
        : Promise.resolve([]),
    ]);

    const busy: IInterval[] = [
      ...blocks.map((b) => ({ start: b.startAt, end: b.endAt })),
      ...appointments.map((a) => ({ start: a.startAt, end: a.endAt })),
    ];

    const windows: IAvailabilityWindow[] = [];
    for (const assignment of assignments) {
      if (!assignment.startTime || !assignment.endTime) {
        continue;
      }
      if (!this.isWithinDateRange(assignment.startDate, assignment.endDate, dateISO, timeZone)) {
        continue;
      }

      const windowStart = zonedWallTimeToUtc(
        dateISO,
        minutesFromDbTime(assignment.startTime),
        timeZone,
      );
      const windowEnd = zonedWallTimeToUtc(
        dateISO,
        minutesFromDbTime(assignment.endTime),
        timeZone,
      );
      if (windowEnd <= windowStart) {
        continue;
      }

      const free = subtractBusy({ start: windowStart, end: windowEnd }, busy);
      for (const interval of free) {
        windows.push({
          startAt: interval.start.toISOString(),
          endAt: interval.end.toISOString(),
          professionalId: assignment.professionalId,
          professionalName: assignment.professional.name,
        });
      }
    }

    windows.sort((a, b) => a.startAt.localeCompare(b.startAt));

    return { operationalScheduleId, date: dateISO, timeZone, windows };
  }

  private isWithinDateRange(
    startDate: Date | null,
    endDate: Date | null,
    dateISO: string,
    timeZone: string,
  ): boolean {
    const dayMidday = zonedWallTimeToUtc(dateISO, 12 * 60, timeZone);
    if (startDate && dayMidday < startDate) {
      return false;
    }
    if (endDate && dayMidday > endDate) {
      return false;
    }
    return true;
  }
}
