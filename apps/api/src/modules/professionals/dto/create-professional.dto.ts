import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import type { ICreateProfessionalRequest } from '@barbershop/contracts';

export class CreateProfessionalDto implements ICreateProfessionalRequest {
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
}
