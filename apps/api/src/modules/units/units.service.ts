import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IPaginatedResponse, IUnit } from '@barbershop/contracts';
import { ResourceStatus } from '../../generated/prisma/enums';
import type { Unit } from '../../generated/prisma/client';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { ListUnitsQueryDto } from './dto/list-units-query.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

function toUnitResponse(unit: Unit): IUnit {
  return {
    id: unit.id,
    name: unit.name,
    address: unit.address,
    phone: unit.phone,
    status: unit.status,
    createdAt: unit.createdAt.toISOString(),
    updatedAt: unit.updatedAt.toISOString(),
  };
}

@Injectable()
export class UnitsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateUnitDto): Promise<IUnit> {
    const unit = await this.prisma.unit.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        name: dto.name,
        address: dto.address ?? null,
        phone: dto.phone ?? null,
      },
    });
    return toUnitResponse(unit);
  }

  async list(query: ListUnitsQueryDto): Promise<IPaginatedResponse<IUnit>> {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.unit.findMany({
        where,
        orderBy: query.orderBy(['name', 'createdAt', 'status'], 'name'),
        skip: query.skip,
        take: query.pageSize,
      }),
      this.prisma.unit.count({ where }),
    ]);

    return {
      items: items.map(toUnitResponse),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findById(id: string): Promise<IUnit> {
    const unit = await this.prisma.unit.findUnique({ where: { id } });
    if (!unit) {
      throw new NotFoundException('Unit not found');
    }
    return toUnitResponse(unit);
  }

  async update(id: string, dto: UpdateUnitDto): Promise<IUnit> {
    await this.findById(id);
    const unit = await this.prisma.unit.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      },
    });
    return toUnitResponse(unit);
  }

  async activate(id: string): Promise<IUnit> {
    return this.setStatus(id, ResourceStatus.ACTIVE);
  }

  async deactivate(id: string): Promise<IUnit> {
    return this.setStatus(id, ResourceStatus.INACTIVE);
  }

  private async setStatus(id: string, status: ResourceStatus): Promise<IUnit> {
    await this.findById(id);
    const unit = await this.prisma.unit.update({ where: { id }, data: { status } });
    return toUnitResponse(unit);
  }
}
