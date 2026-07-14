import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import type { ICreateCustomerRequest } from '@barbershop/contracts';

export class CreateCustomerDto implements ICreateCustomerRequest {
  @IsString()
  @Length(2, 120)
  name: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  email?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | undefined;
}
