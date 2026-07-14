import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  IOperationalSchedule,
  IPaginatedResponse,
  IScheduleUsage,
} from '@barbershop/contracts';
import { AppointmentStatus, AuditAction, ResourceStatus } from '../../generated/prisma/enums';
import type { OperationalSchedule } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { CreateOperationalScheduleDto } from './dto/create-operational-schedule.dto';
import { ListOperationalSchedulesQueryDto } from './dto/list-operational-schedules-query.dto';
import { UpdateOperationalScheduleDto } from './dto/update-operational-schedule.dto';

type ScheduleWithUnit = OperationalSchedule & { unit: { name: string } };

function toResponse(schedule: ScheduleWithUnit): IOperationalSchedule {
  return {
    id: schedule.id,
    unitId: schedule.unitId,
    unitName: schedule.unit.name,
    displayName: schedule.displayName,
    description: schedule.description,
    status: schedule.status,
    activatedAt: schedule.activatedAt?.toISOString() ?? null,
    deactivatedAt: schedule.deactivatedAt?.toISOString() ?? null,
    createdAt: schedule.createdAt.toISOString(),
    updatedAt: schedule.updatedAt.toISOString(),
  };
}

const INCLUDE_UNIT = { unit: { select: { name: true } } } as const;

@Injectable()
export class OperationalSchedulesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly rawPrisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /** Cadastro é livre (além do limite); toda agenda nasce INATIVA. */
  async create(dto: CreateOperationalScheduleDto): Promise<IOperationalSchedule> {
    const unit = await this.prisma.unit.findUnique({ where: { id: dto.unitId } });
    if (!unit) {
      throw new NotFoundException('Unit not found');
    }

    const schedule = await this.prisma.operationalSchedule.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        unitId: dto.unitId,
        displayName: dto.displayName,
        description: dto.description ?? null,
      },
    });
    return this.findById(schedule.id);
  }

  async list(
    query: ListOperationalSchedulesQueryDto,
  ): Promise<IPaginatedResponse<IOperationalSchedule>> {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.unitId ? { unitId: query.unitId } : {}),
      ...(query.search
        ? { displayName: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.operationalSchedule.findMany({
        where,
        include: INCLUDE_UNIT,
        orderBy: query.orderBy(['displayName', 'createdAt', 'status'], 'displayName'),
        skip: query.skip,
        take: query.pageSize,
      }),
      this.prisma.operationalSchedule.count({ where }),
    ]);

    return {
      items: (items as ScheduleWithUnit[]).map(toResponse),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findById(id: string): Promise<IOperationalSchedule> {
    const schedule = await this.prisma.operationalSchedule.findUnique({
      where: { id },
      include: INCLUDE_UNIT,
    });
    if (!schedule) {
      throw new NotFoundException('Operational schedule not found');
    }
    return toResponse(schedule);
  }

  async usage(): Promise<IScheduleUsage> {
    const tenantId = this.tenantContext.tenantId;
    const [tenant, active] = await Promise.all([
      this.rawPrisma.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
      this.prisma.operationalSchedule.count({ where: { status: ResourceStatus.ACTIVE } }),
    ]);

    return {
      limit: tenant.maxOperationalSchedules,
      active,
      available: Math.max(tenant.maxOperationalSchedules - active, 0),
    };
  }

  async update(id: string, dto: UpdateOperationalScheduleDto): Promise<IOperationalSchedule> {
    const current = await this.findById(id);

    if (dto.unitId !== undefined && dto.unitId !== current.unitId) {
      if (current.status === ResourceStatus.ACTIVE) {
        throw new ConflictException('Deactivate the schedule before moving it to another unit');
      }
      const unit = await this.prisma.unit.findUnique({ where: { id: dto.unitId } });
      if (!unit) {
        throw new NotFoundException('Unit not found');
      }
    }

    await this.prisma.operationalSchedule.update({
      where: { id },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.unitId !== undefined ? { unitId: dto.unitId } : {}),
      },
    });
    return this.findById(id);
  }

  /**
   * Ativação valida o limite contratado sob lock do tenant (FOR UPDATE),
   * impedindo que ativações concorrentes excedam o contratado.
   */
  async activate(id: string): Promise<IOperationalSchedule> {
    const tenantId = this.tenantContext.tenantId;
    const schedule = await this.findById(id);

    if (schedule.status === ResourceStatus.ACTIVE) {
      return schedule;
    }

    const userId = this.tenantContext.current()?.userId ?? null;

    await this.rawPrisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId} FOR UPDATE`;

      const [tenant, activeCount] = await Promise.all([
        tx.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
        tx.operationalSchedule.count({
          where: { tenantId, status: ResourceStatus.ACTIVE },
        }),
      ]);

      if (activeCount >= tenant.maxOperationalSchedules) {
        throw new ConflictException(
          `Seu plano permite até ${tenant.maxOperationalSchedules} Agendas Operacionais ativas. ` +
            'Contrate uma agenda adicional ou desative uma agenda existente para continuar.',
        );
      }

      await tx.operationalSchedule.update({
        where: { id, tenantId },
        data: { status: ResourceStatus.ACTIVE, activatedAt: new Date(), deactivatedAt: null },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: AuditAction.UPDATE,
          entity: 'OperationalSchedule',
          entityId: id,
          changes: { data: { status: ResourceStatus.ACTIVE } },
        },
      });
    });

    return this.findById(id);
  }

  /** Desativação é bloqueada enquanto houver agendamentos futuros na agenda. */
  async deactivate(id: string): Promise<IOperationalSchedule> {
    const schedule = await this.findById(id);
    if (schedule.status === ResourceStatus.INACTIVE) {
      return schedule;
    }

    const futureAppointments = await this.prisma.appointment.count({
      where: {
        operationalScheduleId: id,
        startAt: { gt: new Date() },
        status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED] },
      },
    });

    if (futureAppointments > 0) {
      throw new ConflictException(
        'Existem agendamentos futuros nesta agenda. Reagende, transfira ou cancele antes de desativá-la.',
      );
    }

    await this.prisma.operationalSchedule.update({
      where: { id },
      data: { status: ResourceStatus.INACTIVE, deactivatedAt: new Date() },
    });
    return this.findById(id);
  }
}
