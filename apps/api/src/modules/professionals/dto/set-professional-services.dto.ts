import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';
import type { ISetProfessionalServicesRequest } from '@barbershop/contracts';

export class SetProfessionalServicesDto implements ISetProfessionalServicesRequest {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  serviceIds: string[];
}
