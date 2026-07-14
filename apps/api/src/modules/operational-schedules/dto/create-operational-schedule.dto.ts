import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import type { ICreateOperationalScheduleRequest } from '@barbershop/contracts';

export class CreateOperationalScheduleDto implements ICreateOperationalScheduleRequest {
  @IsUUID()
  unitId: string;

  @IsString()
  @Length(2, 120)
  displayName: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string | undefined;
}
