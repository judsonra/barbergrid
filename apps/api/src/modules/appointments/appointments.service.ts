import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { IAppointment, IAvailabilityWindow } from '@barbershop/contracts';
import { AppointmentStatus, AuditAction, ResourceStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { AvailabilityService } from '../scheduling/availability.service';
import { utcToZonedDateISO } from '../../shared/time/timezone.util';
import { APPOINTMENT_INCLUDE, toAppointmentResponse } from './appointment.mapper';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

/** Estados que ocupam o horário da agenda (usados na checagem de conflito). */
const BUSY_STATUSES = [
  AppointmentStatus.SCHEDULED,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.IN_PROGRESS,
];

@Injectable()
export class AppointmentsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly rawPrisma: PrismaService,
    private readonly availabilityService: AvailabilityService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateAppointmentDto): Promise<IAppointment> {
    const tenantId = this.tenantContext.tenantId;
    const startAt = new Date(dto.startAt);

    const schedule = await this.prisma.operationalSchedule.findUnique({
      where: { id: dto.operationalScheduleId },
    });
    if (!schedule) {
      throw new NotFoundException('Operational schedule not found');
    }
    if (schedule.status !== ResourceStatus.ACTIVE) {
      throw new ConflictException('A agenda precisa estar ativa para receber agendamentos');
    }

    const [service, customer] = await Promise.all([
      this.prisma.service.findUnique({ where: { id: dto.serviceId } }),
      this.prisma.customer.findUnique({ where: { id: dto.customerId } }),
    ]);
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);

    // Valida que o intervalo cabe numa janela de trabalho (escala, sem bloqueio).
    // Conflito com agendamento existente é tratado no lock transacional (409).
    const dateISO = utcToZonedDateISO(startAt, this.availabilityService.timeZone);
    const windows = await this.availabilityService.workingWindows(
      dto.operationalScheduleId,
      dateISO,
    );
    const professionalId = this.resolveProfessional(windows, startAt, endAt, dto);

    // Reserva sob lock do tenant+agenda: impede dupla reserva concorrente.
    const appointmentId = await this.rawPrisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM operational_schedules WHERE id = ${dto.operationalScheduleId} AND tenant_id = ${tenantId} FOR UPDATE`;

      const conflicts = await tx.appointment.count({
        where: {
          tenantId,
          operationalScheduleId: dto.operationalScheduleId,
          status: { in: BUSY_STATUSES },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
      });
      if (conflicts > 0) {
        throw new ConflictException('Já existe um agendamento nesse horário para esta agenda');
      }

      const created = await tx.appointment.create({
        data: {
          tenantId,
          unitId: schedule.unitId,
          operationalScheduleId: dto.operationalScheduleId,
          professionalId,
          customerId: dto.customerId,
          serviceId: dto.serviceId,
          startAt,
          endAt,
          notes: dto.notes ?? null,
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: this.tenantContext.current()?.userId ?? null,
          action: AuditAction.CREATE,
          entity: 'Appointment',
          entityId: created.id,
          changes: { data: { startAt: startAt.toISOString(), endAt: endAt.toISOString() } },
        },
      });
      return created.id;
    });

    return this.findById(appointmentId);
  }

  async findById(id: string): Promise<IAppointment> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: APPOINTMENT_INCLUDE,
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    return toAppointmentResponse(appointment);
  }

  /**
   * Escolhe o profissional do agendamento a partir das janelas de disponibilidade
   * que contêm o intervalo. Se o cliente informou um profissional, valida que ele
   * cobre o horário; senão, usa o profissional da janela que contém o slot.
   */
  private resolveProfessional(
    windows: IAvailabilityWindow[],
    startAt: Date,
    endAt: Date,
    dto: CreateAppointmentDto,
  ): string {
    const containing = windows.filter(
      (w) => new Date(w.startAt) <= startAt && new Date(w.endAt) >= endAt,
    );
    if (containing.length === 0) {
      throw new BadRequestException(
        'O horário solicitado está fora da disponibilidade da agenda (escala, bloqueio ou conflito).',
      );
    }

    if (dto.professionalId) {
      const match = containing.find((w) => w.professionalId === dto.professionalId);
      if (!match) {
        throw new BadRequestException(
          'O profissional informado não está disponível para esse horário.',
        );
      }
      return dto.professionalId;
    }

    // Sem profissional informado: usa o da primeira janela que contém o slot.
    return containing[0]!.professionalId;
  }
}
