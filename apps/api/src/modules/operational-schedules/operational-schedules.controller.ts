import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type {
  IOperationalSchedule,
  IPaginatedResponse,
  IScheduleUsage,
} from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { CreateOperationalScheduleDto } from './dto/create-operational-schedule.dto';
import { ListOperationalSchedulesQueryDto } from './dto/list-operational-schedules-query.dto';
import { UpdateOperationalScheduleDto } from './dto/update-operational-schedule.dto';
import { OperationalSchedulesService } from './operational-schedules.service';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('operational-schedules')
export class OperationalSchedulesController {
  constructor(private readonly schedulesService: OperationalSchedulesService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateOperationalScheduleDto): Promise<IOperationalSchedule> {
    return this.schedulesService.create(dto);
  }

  @Get()
  list(
    @Query() query: ListOperationalSchedulesQueryDto,
  ): Promise<IPaginatedResponse<IOperationalSchedule>> {
    return this.schedulesService.list(query);
  }

  @Get('usage')
  usage(): Promise<IScheduleUsage> {
    return this.schedulesService.usage();
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<IOperationalSchedule> {
    return this.schedulesService.findById(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOperationalScheduleDto,
  ): Promise<IOperationalSchedule> {
    return this.schedulesService.update(id, dto);
  }

  @Post(':id/activate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  activate(@Param('id', ParseUUIDPipe) id: string): Promise<IOperationalSchedule> {
    return this.schedulesService.activate(id);
  }

  @Post(':id/deactivate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<IOperationalSchedule> {
    return this.schedulesService.deactivate(id);
  }
}
