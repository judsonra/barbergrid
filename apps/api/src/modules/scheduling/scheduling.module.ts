import { Module } from '@nestjs/common';
import { AvailabilityService } from './availability.service';
import { SchedulingController } from './scheduling.controller';
import { SchedulingService } from './scheduling.service';

@Module({
  controllers: [SchedulingController],
  providers: [SchedulingService, AvailabilityService],
  exports: [AvailabilityService],
})
export class SchedulingModule {}
