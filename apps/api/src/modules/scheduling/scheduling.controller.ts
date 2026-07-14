import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import type {
  IAvailabilityResponse,
  IScheduleAssignment,
  IScheduleBlock,
  ISlotsResponse,
} from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { AvailabilityService } from './availability.service';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { CreateBlockDto } from './dto/create-block.dto';
import { SlotsQueryDto } from './dto/slots-query.dto';
import { SchedulingService } from './scheduling.service';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('operational-schedules/:scheduleId')
export class SchedulingController {
  constructor(
    private readonly schedulingService: SchedulingService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  @Get('availability')
  availability(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Query() query: AvailabilityQueryDto,
  ): Promise<IAvailabilityResponse> {
    return this.availabilityService.forDate(scheduleId, query.date);
  }

  @Get('slots')
  slots(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Query() query: SlotsQueryDto,
  ): Promise<ISlotsResponse> {
    return this.availabilityService.slots(
      scheduleId,
      query.serviceId,
      query.date,
      query.granularity,
    );
  }

  @Get('assignments')
  listAssignments(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
  ): Promise<IScheduleAssignment[]> {
    return this.schedulingService.listAssignments(scheduleId);
  }

  @Post('assignments')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  createAssignment(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Body() dto: CreateAssignmentDto,
  ): Promise<IScheduleAssignment> {
    return this.schedulingService.createAssignment(scheduleId, dto);
  }

  @Delete('assignments/:assignmentId')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(204)
  removeAssignment(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ): Promise<void> {
    return this.schedulingService.removeAssignment(scheduleId, assignmentId);
  }

  @Get('blocks')
  listBlocks(@Param('scheduleId', ParseUUIDPipe) scheduleId: string): Promise<IScheduleBlock[]> {
    return this.schedulingService.listBlocks(scheduleId);
  }

  @Post('blocks')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  createBlock(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Body() dto: CreateBlockDto,
  ): Promise<IScheduleBlock> {
    return this.schedulingService.createBlock(scheduleId, dto);
  }

  @Delete('blocks/:blockId')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(204)
  removeBlock(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Param('blockId', ParseUUIDPipe) blockId: string,
  ): Promise<void> {
    return this.schedulingService.removeBlock(scheduleId, blockId);
  }
}
