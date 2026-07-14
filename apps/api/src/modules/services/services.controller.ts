import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { IPaginatedResponse, IServiceItem } from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { CreateServiceDto } from './dto/create-service.dto';
import { ListServicesQueryDto } from './dto/list-services-query.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServicesService } from './services.service';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateServiceDto): Promise<IServiceItem> {
    return this.servicesService.create(dto);
  }

  @Get()
  list(@Query() query: ListServicesQueryDto): Promise<IPaginatedResponse<IServiceItem>> {
    return this.servicesService.list(query);
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<IServiceItem> {
    return this.servicesService.findById(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<IServiceItem> {
    return this.servicesService.update(id, dto);
  }

  @Post(':id/activate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  activate(@Param('id', ParseUUIDPipe) id: string): Promise<IServiceItem> {
    return this.servicesService.activate(id);
  }

  @Post(':id/deactivate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<IServiceItem> {
    return this.servicesService.deactivate(id);
  }
}
