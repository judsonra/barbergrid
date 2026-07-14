import { IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import type { ICreateAppointmentRequest } from '@barbershop/contracts';

export class CreateAppointmentDto implements ICreateAppointmentRequest {
  @IsUUID()
  operationalScheduleId: string;

  @IsUUID()
  customerId: string;

  @IsUUID()
  serviceId: string;

  @IsISO8601()
  startAt: string;

  @IsOptional()
  @IsUUID()
  professionalId?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | undefined;
}
