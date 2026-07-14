import { IsISO8601, IsOptional, IsUUID } from 'class-validator';
import type { IListAppointmentsQuery } from '@barbershop/contracts';

export class ListAppointmentsQueryDto implements IListAppointmentsQuery {
  @IsISO8601()
  from: string;

  @IsISO8601()
  to: string;

  @IsOptional()
  @IsUUID()
  operationalScheduleId?: string;

  @IsOptional()
  @IsUUID()
  professionalId?: string;

  @IsOptional()
  @IsUUID()
  unitId?: string;
}
