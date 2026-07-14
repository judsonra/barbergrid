import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import type { ICreateUnitRequest } from '@barbershop/contracts';

export class CreateUnitDto implements ICreateUnitRequest {
  @IsString()
  @Length(2, 120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | undefined;
}
