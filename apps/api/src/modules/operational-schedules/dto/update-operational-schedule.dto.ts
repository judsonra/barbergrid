import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import type { IUpdateOperationalScheduleRequest } from '@barbershop/contracts';

export class UpdateOperationalScheduleDto implements IUpdateOperationalScheduleRequest {
  @IsOptional()
  @IsString()
  @Length(2, 120)
  displayName?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string | undefined;

  @IsOptional()
  @IsUUID()
  unitId?: string | undefined;
}
