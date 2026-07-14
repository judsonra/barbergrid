import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';
import type { ICreateScheduleAssignmentRequest } from '@barbershop/contracts';

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CreateAssignmentDto implements ICreateScheduleAssignmentRequest {
  @IsUUID()
  professionalId: string;

  @IsInt()
  @Min(0)
  @Max(6)
  weekday: number;

  @Matches(HH_MM, { message: 'startTime deve estar no formato HH:MM' })
  startTime: string;

  @Matches(HH_MM, { message: 'endTime deve estar no formato HH:MM' })
  endTime: string;

  @IsOptional()
  @Matches(ISO_DATE, { message: 'startDate deve estar no formato YYYY-MM-DD' })
  startDate?: string | undefined;

  @IsOptional()
  @Matches(ISO_DATE, { message: 'endDate deve estar no formato YYYY-MM-DD' })
  endDate?: string | undefined;
}
