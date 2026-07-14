import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IPaginatedResponse, IServiceItem } from '@barbershop/contracts';
import { ResourceStatus } from '../../generated/prisma/enums';
import type { Service } from '../../generated/prisma/client';
import { TENANT_PRISMA, TenantPrismaClient } from '../../infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { ListServicesQueryDto } from './dto/list-services-query.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

function toResponse(service: Service): IServiceItem {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    price: service.price.toString(),
    status: service.status,
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
  };
}

@Injectable()
export class ServicesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrismaClient,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateServiceDto): Promise<IServiceItem> {
    const service = await this.prisma.service.create({
      data: {
        tenantId: this.tenantContext.tenantId,
        name: dto.name,
        description: dto.description ?? null,
        durationMinutes: dto.durationMinutes,
        price: dto.price,
      },
    });
    return toResponse(service);
  }

  async list(query: ListServicesQueryDto): Promise<IPaginatedResponse<IServiceItem>> {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        orderBy: query.orderBy(['name', 'createdAt', 'status'], 'name'),
        skip: query.skip,
        take: query.pageSize,
      }),
      this.prisma.service.count({ where }),
    ]);

    return {
      items: items.map(toResponse),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findById(id: string): Promise<IServiceItem> {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return toResponse(service);
  }

  async update(id: string, dto: UpdateServiceDto): Promise<IServiceItem> {
    await this.findById(id);
    const service = await this.prisma.service.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.durationMinutes !== undefined ? { durationMinutes: dto.durationMinutes } : {}),
        ...(dto.price !== undefined ? { price: dto.price } : {}),
      },
    });
    return toResponse(service);
  }

  async activate(id: string): Promise<IServiceItem> {
    return this.setStatus(id, ResourceStatus.ACTIVE);
  }

  async deactivate(id: string): Promise<IServiceItem> {
    return this.setStatus(id, ResourceStatus.INACTIVE);
  }

  private async setStatus(id: string, status: ResourceStatus): Promise<IServiceItem> {
    await this.findById(id);
    const service = await this.prisma.service.update({ where: { id }, data: { status } });
    return toResponse(service);
  }
}
