import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  IPaginatedResponse,
  IProfessional,
  IProfessionalUnitLink,
} from '@barbershop/contracts';
import { ResourceStatus } from '../../generated/prisma/enums';
import type { Professional } from '../../generated/prisma/client';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { CreateProfessionalDto } from './dto/create-professional.dto';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { SetProfessionalUnitsDto } from './dto/set-professional-units.dto';
import { UpdateProfessionalDto } from './dto/update-professional.dto';

type ProfessionalWithUnits = Professional & {
  professionalUnits: { unitId: string; status: ResourceStatus; unit: { name: string } }[];
};

function toResponse(professional: ProfessionalWithUnits): IProfessional {
  const units: IProfessionalUnitLink[] = professional.professionalUnits.map((link) => ({
    unitId: link.unitId,
    unitName: link.unit.name,
    status: link.status,
  }));

  return {
    id: professional.id,
    name: professional.name,
    email: professional.email,
    phone: professional.phone,
    status: professional.status,
    units,
    createdAt: professional.createdAt.toISOString(),
    updatedAt: professional.updatedAt.toISOString(),
  };
}

const INCLUDE_UNITS = {
  professionalUnits: {
    include: { unit: { select: { name: true } } },
  },
} as const;

@Injectable()
export class ProfessionalsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateProfessionalDto): Promise<IProfessional> {
    const professional = await this.prisma.professional.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        name: dto.name,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
      },
    });
    return this.findById(professional.id);
  }

  async list(query: ListProfessionalsQueryDto): Promise<IPaginatedResponse<IProfessional>> {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : {}),
      ...(query.unitId
        ? {
            professionalUnits: {
              some: { unitId: query.unitId, status: ResourceStatus.ACTIVE },
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.professional.findMany({
        where,
        include: INCLUDE_UNITS,
        orderBy: { name: 'asc' },
        skip: query.skip,
        take: query.pageSize,
      }),
      this.prisma.professional.count({ where }),
    ]);

    return {
      items: (items as ProfessionalWithUnits[]).map(toResponse),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findById(id: string): Promise<IProfessional> {
    const professional = await this.prisma.professional.findUnique({
      where: { id },
      include: INCLUDE_UNITS,
    });
    if (!professional) {
      throw new NotFoundException('Professional not found');
    }
    return toResponse(professional as ProfessionalWithUnits);
  }

  async update(id: string, dto: UpdateProfessionalDto): Promise<IProfessional> {
    await this.findById(id);
    await this.prisma.professional.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      },
    });
    return this.findById(id);
  }

  async activate(id: string): Promise<IProfessional> {
    return this.setStatus(id, ResourceStatus.ACTIVE);
  }

  async deactivate(id: string): Promise<IProfessional> {
    return this.setStatus(id, ResourceStatus.INACTIVE);
  }

  /**
   * Define o conjunto de unidades ativas do profissional.
   * Vínculos removidos são desativados (histórico preservado); reincluídos são reativados.
   */
  async setUnits(id: string, dto: SetProfessionalUnitsDto): Promise<IProfessional> {
    await this.findById(id);

    if (dto.unitIds.length > 0) {
      const validUnits = await this.prisma.unit.count({ where: { id: { in: dto.unitIds } } });
      if (validUnits !== dto.unitIds.length) {
        throw new NotFoundException('One or more units were not found');
      }
    }

    const existingLinks = await this.prisma.professionalUnit.findMany({
      where: { professionalId: id },
    });
    const requested = new Set(dto.unitIds);

    for (const link of existingLinks) {
      const shouldBeActive = requested.has(link.unitId);
      const targetStatus = shouldBeActive ? ResourceStatus.ACTIVE : ResourceStatus.INACTIVE;
      if (link.status !== targetStatus) {
        await this.prisma.professionalUnit.update({
          where: { id: link.id },
          data: { status: targetStatus },
        });
      }
      requested.delete(link.unitId);
    }

    for (const unitId of requested) {
      await this.prisma.professionalUnit.create({
        data: {
          tenantId: this.tenantContext.tenantId,
          professionalId: id,
          unitId,
        },
      });
    }

    return this.findById(id);
  }

  private async setStatus(id: string, status: ResourceStatus): Promise<IProfessional> {
    await this.findById(id);
    await this.prisma.professional.update({ where: { id }, data: { status } });
    return this.findById(id);
  }
}
