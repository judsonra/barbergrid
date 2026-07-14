import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IScheduleAssignment, IScheduleBlock } from '@barbershop/contracts';
import type { OperationalScheduleProfessional, ScheduleBlock } from '../../generated/prisma/client';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { minutesFromDbTime } from '../../shared/time/timezone.util';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { CreateBlockDto } from './dto/create-block.dto';

type AssignmentWithProfessional = OperationalScheduleProfessional & {
  professional: { name: string };
};

function minutesToHHMM(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function toDbTime(hhmm: string): Date {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, h, m));
}

function toDbDate(dateISO: string): Date {
  const [y = 1970, m = 1, d = 1] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function assignmentToResponse(assignment: AssignmentWithProfessional): IScheduleAssignment {
  return {
    id: assignment.id,
    operationalScheduleId: assignment.operationalScheduleId,
    professionalId: assignment.professionalId,
    professionalName: assignment.professional.name,
    weekday: assignment.weekday ?? 0,
    startTime: assignment.startTime ? minutesToHHMM(minutesFromDbTime(assignment.startTime)) : '',
    endTime: assignment.endTime ? minutesToHHMM(minutesFromDbTime(assignment.endTime)) : '',
    startDate: assignment.startDate ? assignment.startDate.toISOString().slice(0, 10) : null,
    endDate: assignment.endDate ? assignment.endDate.toISOString().slice(0, 10) : null,
    status: assignment.status,
  };
}

function blockToResponse(block: ScheduleBlock): IScheduleBlock {
  return {
    id: block.id,
    operationalScheduleId: block.operationalScheduleId,
    reason: block.reason,
    startAt: block.startAt.toISOString(),
    endAt: block.endAt.toISOString(),
  };
}

@Injectable()
export class SchedulingService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly tenantContext: TenantContextService,
  ) {}

  // ---- Escala (assignments) ----

  async createAssignment(
    scheduleId: string,
    dto: CreateAssignmentDto,
  ): Promise<IScheduleAssignment> {
    await this.ensureSchedule(scheduleId);
    await this.ensureProfessional(dto.professionalId);

    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('startTime deve ser anterior a endTime');
    }

    const created = await this.prisma.operationalScheduleProfessional.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        operationalScheduleId: scheduleId,
        professionalId: dto.professionalId,
        weekday: dto.weekday,
        startTime: toDbTime(dto.startTime),
        endTime: toDbTime(dto.endTime),
        startDate: dto.startDate ? toDbDate(dto.startDate) : null,
        endDate: dto.endDate ? toDbDate(dto.endDate) : null,
      },
      include: { professional: { select: { name: true } } },
    });
    return assignmentToResponse(created);
  }

  async listAssignments(scheduleId: string): Promise<IScheduleAssignment[]> {
    await this.ensureSchedule(scheduleId);
    const items = await this.prisma.operationalScheduleProfessional.findMany({
      where: { operationalScheduleId: scheduleId },
      include: { professional: { select: { name: true } } },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });
    return (items as AssignmentWithProfessional[]).map(assignmentToResponse);
  }

  async removeAssignment(scheduleId: string, assignmentId: string): Promise<void> {
    await this.ensureSchedule(scheduleId);
    const assignment = await this.prisma.operationalScheduleProfessional.findUnique({
      where: { id: assignmentId },
    });
    if (!assignment || assignment.operationalScheduleId !== scheduleId) {
      throw new NotFoundException('Assignment not found');
    }
    await this.prisma.operationalScheduleProfessional.delete({ where: { id: assignmentId } });
  }

  // ---- Bloqueios (blocks) ----

  async createBlock(scheduleId: string, dto: CreateBlockDto): Promise<IScheduleBlock> {
    await this.ensureSchedule(scheduleId);
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    if (endAt <= startAt) {
      throw new BadRequestException('startAt deve ser anterior a endAt');
    }

    const created = await this.prisma.scheduleBlock.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        operationalScheduleId: scheduleId,
        reason: dto.reason ?? null,
        startAt,
        endAt,
      },
    });
    return blockToResponse(created);
  }

  async listBlocks(scheduleId: string): Promise<IScheduleBlock[]> {
    await this.ensureSchedule(scheduleId);
    const items = await this.prisma.scheduleBlock.findMany({
      where: { operationalScheduleId: scheduleId },
      orderBy: { startAt: 'asc' },
    });
    return items.map(blockToResponse);
  }

  async removeBlock(scheduleId: string, blockId: string): Promise<void> {
    await this.ensureSchedule(scheduleId);
    const block = await this.prisma.scheduleBlock.findUnique({ where: { id: blockId } });
    if (!block || block.operationalScheduleId !== scheduleId) {
      throw new NotFoundException('Block not found');
    }
    await this.prisma.scheduleBlock.delete({ where: { id: blockId } });
  }

  private async ensureSchedule(scheduleId: string): Promise<void> {
    const schedule = await this.prisma.operationalSchedule.findUnique({
      where: { id: scheduleId },
    });
    if (!schedule) {
      throw new NotFoundException('Operational schedule not found');
    }
  }

  private async ensureProfessional(professionalId: string): Promise<void> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: professionalId },
    });
    if (!professional) {
      throw new NotFoundException('Professional not found');
    }
  }
}
