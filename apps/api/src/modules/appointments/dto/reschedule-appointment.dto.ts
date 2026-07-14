import { IsISO8601, IsOptional, IsUUID } from 'class-validator';
import type { IRescheduleAppointmentRequest } from '@barbershop/contracts';

export class RescheduleAppointmentDto implements IRescheduleAppointmentRequest {
  @IsISO8601()
  startAt: string;

  @IsOptional()
  @IsUUID()
  operationalScheduleId?: string | undefined;

  @IsOptional()
  @IsUUID()
  professionalId?: string | undefined;
}
