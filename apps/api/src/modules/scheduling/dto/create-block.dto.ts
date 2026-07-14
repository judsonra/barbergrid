import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';
import type { ICreateScheduleBlockRequest } from '@barbershop/contracts';

export class CreateBlockDto implements ICreateScheduleBlockRequest {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string | undefined;

  @IsISO8601()
  startAt: string;

  @IsISO8601()
  endAt: string;
}
