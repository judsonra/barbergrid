import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';
import type { ISetProfessionalUnitsRequest } from '@barbershop/contracts';

export class SetProfessionalUnitsDto implements ISetProfessionalUnitsRequest {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  unitIds: string[];
}
