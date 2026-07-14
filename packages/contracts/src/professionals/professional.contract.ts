import type { IProfessionalServiceLink } from '../services/service.contract';
import type { ResourceStatusValue } from '../units/unit.contract';

export interface IProfessionalUnitLink {
  unitId: string;
  unitName: string;
  status: ResourceStatusValue;
}

export interface IProfessional {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: ResourceStatusValue;
  units: IProfessionalUnitLink[];
  services: IProfessionalServiceLink[];
  createdAt: string;
  updatedAt: string;
}

export interface ICreateProfessionalRequest {
  name: string;
  email?: string | undefined;
  phone?: string | undefined;
}

export type IUpdateProfessionalRequest = Partial<ICreateProfessionalRequest>;

export interface ISetProfessionalUnitsRequest {
  unitIds: string[];
}
