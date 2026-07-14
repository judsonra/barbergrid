import { IsString, Length } from 'class-validator';
import type { IOnboardingRequest } from '@barbershop/contracts';

export class CreateOnboardingDto implements IOnboardingRequest {
  @IsString()
  @Length(2, 120)
  tenantName: string;

  @IsString()
  @Length(2, 120)
  unitName: string;
}
