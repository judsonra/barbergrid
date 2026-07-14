import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { IPaginatedResponse, IUnit } from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { CreateUnitDto } from './dto/create-unit.dto';
import { ListUnitsQueryDto } from './dto/list-units-query.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { UnitsService } from './units.service';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('units')
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateUnitDto): Promise<IUnit> {
    return this.unitsService.create(dto);
  }

  @Get()
  list(@Query() query: ListUnitsQueryDto): Promise<IPaginatedResponse<IUnit>> {
    return this.unitsService.list(query);
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<IUnit> {
    return this.unitsService.findById(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUnitDto): Promise<IUnit> {
    return this.unitsService.update(id, dto);
  }

  @Post(':id/activate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  activate(@Param('id', ParseUUIDPipe) id: string): Promise<IUnit> {
    return this.unitsService.activate(id);
  }

  @Post(':id/deactivate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<IUnit> {
    return this.unitsService.deactivate(id);
  }
}
