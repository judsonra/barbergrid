import { Module } from '@nestjs/common';
import { OperationalSchedulesController } from './operational-schedules.controller';
import { OperationalSchedulesService } from './operational-schedules.service';

@Module({
  controllers: [OperationalSchedulesController],
  providers: [OperationalSchedulesService],
  exports: [OperationalSchedulesService],
})
export class OperationalSchedulesModule {}
