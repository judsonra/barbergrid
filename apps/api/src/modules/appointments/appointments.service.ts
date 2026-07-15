import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  NOTIFICATION_CONTRACT_VERSION,
  type AppointmentNotificationEventType,
  type IAppointment,
  type IAppointmentNotificationEvent,
  type IAvailabilityWindow,
} from '@barbershop/contracts';
import { randomUUID } from 'crypto';
import { AppointmentStatus, AuditAction, ResourceStatus } from '../../generated/prisma/enums';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { AvailabilityService } from '../scheduling/availability.service';
import { utcToZonedDateISO } from '../../shared/time/timezone.util';
import { canTransition, RESCHEDULABLE_STATUSES } from './appointment-status';
import { APPOINTMENT_INCLUDE, toAppointmentResponse } from './appointment.mapper';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';

/** Estados que ocupam o horário da agenda (usados na checagem de conflito). */
const BUSY_STATUSES = [
  AppointmentStatus.SCHEDULED,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.IN_PROGRESS,
];

interface IReservation {
  tenantId: string;
  scheduleId: string;
  unitId: string;
  startAt: Date;
  endAt: Date;
  professionalId: string;
  customerId: string;
  serviceId: string;
  notes: string | null;
}

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly rawPrisma: PrismaService,
    private readonly availabilityService: AvailabilityService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateAppointmentDto): Promise<IAppointment> {
    const schedule = await this.loadActiveSchedule(dto.operationalScheduleId);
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

    const startAt = new Date(dto.startAt);
    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);
    const professionalId = await this.resolveProfessionalForSlot(
      dto.operationalScheduleId,
      startAt,
      endAt,
      dto.professionalId,
    );

    const id = await this.reserve(
      {
        tenantId: this.tenantContext.tenantId,
        scheduleId: dto.operationalScheduleId,
        unitId: schedule.unitId,
        startAt,
        endAt,
        professionalId,
        customerId: dto.customerId,
        serviceId: dto.serviceId,
        notes: dto.notes ?? null,
      },
      AuditAction.CREATE,
      'APPOINTMENT_CREATED',
    );
    return this.findById(id);
  }

  async list(query: ListAppointmentsQueryDto): Promise<IAppointment[]> {
    const from = new Date(query.from);
    const to = new Date(query.to);

    const items = await this.prisma.appointment.findMany({
      where: {
        startAt: { lt: to },
        endAt: { gt: from },
        ...(query.operationalScheduleId
          ? { operationalScheduleId: query.operationalScheduleId }
          : {}),
        ...(query.professionalId ? { professionalId: query.professionalId } : {}),
        ...(query.unitId ? { unitId: query.unitId } : {}),
      },
      include: APPOINTMENT_INCLUDE,
      orderBy: { startAt: 'asc' },
    });
    return items.map((item) => toAppointmentResponse(item));
  }

  /** Histórico de atendimentos de um cliente (mais recentes primeiro). */
  async listByCustomer(customerId: string): Promise<IAppointment[]> {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    const items = await this.prisma.appointment.findMany({
      where: { customerId },
      include: APPOINTMENT_INCLUDE,
      orderBy: { startAt: 'desc' },
    });
    return items.map((item) => toAppointmentResponse(item));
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

  async reschedule(id: string, dto: RescheduleAppointmentDto): Promise<IAppointment> {
    const appointment = await this.getEntity(id);
    if (!RESCHEDULABLE_STATUSES.includes(appointment.status)) {
      throw new ConflictException(
        `Não é possível reagendar um agendamento no estado ${appointment.status}`,
      );
    }

    const scheduleId = dto.operationalScheduleId ?? appointment.operationalScheduleId;
    const schedule = await this.loadActiveSchedule(scheduleId);
    const service = await this.prisma.service.findUniqueOrThrow({
      where: { id: appointment.serviceId },
    });

    const startAt = new Date(dto.startAt);
    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);
    const professionalId = await this.resolveProfessionalForSlot(
      scheduleId,
      startAt,
      endAt,
      dto.professionalId ?? appointment.professionalId ?? undefined,
    );

    await this.reserve(
      {
        tenantId: this.tenantContext.tenantId,
        scheduleId,
        unitId: schedule.unitId,
        startAt,
        endAt,
        professionalId,
        customerId: appointment.customerId,
        serviceId: appointment.serviceId,
        notes: appointment.notes,
      },
      AuditAction.UPDATE,
      'APPOINTMENT_RESCHEDULED',
      id,
    );
    return this.findById(id);
  }

  confirm(id: string): Promise<IAppointment> {
    return this.transition(id, AppointmentStatus.CONFIRMED);
  }

  start(id: string): Promise<IAppointment> {
    return this.transition(id, AppointmentStatus.IN_PROGRESS);
  }

  complete(id: string): Promise<IAppointment> {
    return this.transition(id, AppointmentStatus.COMPLETED);
  }

  cancel(id: string): Promise<IAppointment> {
    return this.cancelWithNotification(id);
  }

  noShow(id: string): Promise<IAppointment> {
    return this.transition(id, AppointmentStatus.NO_SHOW);
  }

  private async transition(id: string, to: AppointmentStatus): Promise<IAppointment> {
    const appointment = await this.getEntity(id);
    if (!canTransition(appointment.status, to)) {
      throw new ConflictException(`Transição inválida: ${appointment.status} → ${to}`);
    }
    await this.prisma.appointment.update({ where: { id }, data: { status: to } });
    return this.findById(id);
  }

  private async cancelWithNotification(id: string): Promise<IAppointment> {
    const appointment = await this.getEntity(id);
    if (!canTransition(appointment.status, AppointmentStatus.CANCELED)) {
      throw new ConflictException(
        `Transição inválida: ${appointment.status} → ${AppointmentStatus.CANCELED}`,
      );
    }
    const tenantId = this.tenantContext.tenantId;
    await this.rawPrisma.$transaction(async (tx) => {
      await tx.appointment.update({
        where: { id, tenantId },
        data: { status: AppointmentStatus.CANCELED },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: this.tenantContext.current()?.userId ?? null,
          action: AuditAction.UPDATE,
          entity: 'Appointment',
          entityId: id,
          changes: { data: { status: AppointmentStatus.CANCELED } },
        },
      });
      await this.writeNotificationEvent(tx, id, tenantId, 'APPOINTMENT_CANCELED');
    });
    return this.findById(id);
  }

  /**
   * Reserva o horário sob lock do tenant+agenda, impedindo dupla reserva concorrente.
   * Em reagendamento, `excludeId` exclui o próprio agendamento da checagem de conflito.
   */
  private async reserve(
    reservation: IReservation,
    action: AuditAction,
    notificationType: AppointmentNotificationEventType,
    excludeId?: string,
  ): Promise<string> {
    const { tenantId, scheduleId } = reservation;

    return this.rawPrisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM operational_schedules WHERE id = ${scheduleId} AND tenant_id = ${tenantId} FOR UPDATE`;

      const conflicts = await tx.appointment.count({
        where: {
          tenantId,
          operationalScheduleId: scheduleId,
          status: { in: BUSY_STATUSES },
          startAt: { lt: reservation.endAt },
          endAt: { gt: reservation.startAt },
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
      });
      if (conflicts > 0) {
        throw new ConflictException('Já existe um agendamento nesse horário para esta agenda');
      }

      const appointmentId =
        excludeId ??
        (
          await tx.appointment.create({
            data: {
              tenantId,
              unitId: reservation.unitId,
              operationalScheduleId: scheduleId,
              professionalId: reservation.professionalId,
              customerId: reservation.customerId,
              serviceId: reservation.serviceId,
              startAt: reservation.startAt,
              endAt: reservation.endAt,
              notes: reservation.notes,
            },
          })
        ).id;

      if (excludeId) {
        await tx.appointment.update({
          where: { id: excludeId, tenantId },
          data: {
            operationalScheduleId: scheduleId,
            unitId: reservation.unitId,
            professionalId: reservation.professionalId,
            startAt: reservation.startAt,
            endAt: reservation.endAt,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: this.tenantContext.current()?.userId ?? null,
          action,
          entity: 'Appointment',
          entityId: appointmentId,
          changes: {
            data: {
              startAt: reservation.startAt.toISOString(),
              endAt: reservation.endAt.toISOString(),
            },
          },
        },
      });
      await this.writeNotificationEvent(tx, appointmentId, tenantId, notificationType);
      return appointmentId;
    });
  }

  private async writeNotificationEvent(
    tx: Prisma.TransactionClient,
    appointmentId: string,
    tenantId: string,
    type: AppointmentNotificationEventType,
  ): Promise<void> {
    const appointment = await tx.appointment.findUniqueOrThrow({
      where: { id: appointmentId, tenantId },
      include: {
        customer: true,
        service: true,
        unit: true,
        professional: true,
        operationalSchedule: true,
      },
    });
    if (!appointment.customer.email) {
      this.logger.log(
        JSON.stringify({
          event: 'notification.skipped',
          reason: 'customer_without_email',
          appointmentId,
        }),
      );
      return;
    }

    const eventId = randomUUID();
    const event: IAppointmentNotificationEvent = {
      version: NOTIFICATION_CONTRACT_VERSION,
      eventId,
      tenantId,
      appointmentId,
      type,
      occurredAt: new Date().toISOString(),
      snapshot: {
        customerName: appointment.customer.name,
        customerEmail: appointment.customer.email,
        serviceName: appointment.service.name,
        unitName: appointment.unit.name,
        professionalName: appointment.professional?.name ?? null,
        operationalScheduleName: appointment.operationalSchedule.displayName,
        startAt: appointment.startAt.toISOString(),
        endAt: appointment.endAt.toISOString(),
        timeZone: this.availabilityService.timeZone,
      },
    };
    await tx.notificationOutbox.create({
      data: {
        id: eventId,
        tenantId,
        eventType: type,
        payload: event as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private async loadActiveSchedule(scheduleId: string): Promise<{ unitId: string }> {
    const schedule = await this.prisma.operationalSchedule.findUnique({
      where: { id: scheduleId },
    });
    if (!schedule) {
      throw new NotFoundException('Operational schedule not found');
    }
    if (schedule.status !== ResourceStatus.ACTIVE) {
      throw new ConflictException('A agenda precisa estar ativa para receber agendamentos');
    }
    return { unitId: schedule.unitId };
  }

  private async getEntity(id: string): Promise<{
    status: AppointmentStatus;
    operationalScheduleId: string;
    professionalId: string | null;
    customerId: string;
    serviceId: string;
    notes: string | null;
  }> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    return appointment;
  }

  private async resolveProfessionalForSlot(
    scheduleId: string,
    startAt: Date,
    endAt: Date,
    professionalIdInput: string | undefined,
  ): Promise<string> {
    const dateISO = utcToZonedDateISO(startAt, this.availabilityService.timeZone);
    const windows = await this.availabilityService.workingWindows(scheduleId, dateISO);
    return this.pickProfessional(windows, startAt, endAt, professionalIdInput);
  }

  private pickProfessional(
    windows: IAvailabilityWindow[],
    startAt: Date,
    endAt: Date,
    professionalIdInput: string | undefined,
  ): string {
    const containing = windows.filter(
      (w) => new Date(w.startAt) <= startAt && new Date(w.endAt) >= endAt,
    );
    if (containing.length === 0) {
      throw new BadRequestException(
        'O horário solicitado está fora da disponibilidade da agenda (escala ou bloqueio).',
      );
    }

    if (professionalIdInput) {
      const match = containing.find((w) => w.professionalId === professionalIdInput);
      if (!match) {
        throw new BadRequestException(
          'O profissional informado não está disponível para esse horário.',
        );
      }
      return professionalIdInput;
    }

    return containing[0]!.professionalId;
  }
}
