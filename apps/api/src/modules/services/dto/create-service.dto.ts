import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { ICreateServiceRequest } from '@barbershop/contracts';

export class CreateServiceDto implements ICreateServiceRequest {
  @IsString()
  @Length(2, 120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string | undefined;

  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  price: number;
}
