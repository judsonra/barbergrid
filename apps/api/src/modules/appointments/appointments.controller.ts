import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { IAppointment } from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';

const STAFF = [UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST];

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  list(@Query() query: ListAppointmentsQueryDto): Promise<IAppointment[]> {
    return this.appointmentsService.list(query);
  }

  @Post()
  @Roles(...STAFF)
  create(@Body() dto: CreateAppointmentDto): Promise<IAppointment> {
    return this.appointmentsService.create(dto);
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.findById(id);
  }

  @Patch(':id/reschedule')
  @Roles(...STAFF)
  reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleAppointmentDto,
  ): Promise<IAppointment> {
    return this.appointmentsService.reschedule(id, dto);
  }

  @Post(':id/confirm')
  @Roles(...STAFF)
  confirm(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.confirm(id);
  }

  @Post(':id/start')
  start(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.start(id);
  }

  @Post(':id/complete')
  complete(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.complete(id);
  }

  @Post(':id/cancel')
  @Roles(...STAFF)
  cancel(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.cancel(id);
  }

  @Post(':id/no-show')
  @Roles(...STAFF)
  noShow(@Param('id', ParseUUIDPipe) id: string): Promise<IAppointment> {
    return this.appointmentsService.noShow(id);
  }
}
