import type { ResourceStatusValue } from '../units/unit.contract';

export interface IServiceItem {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string;
  status: ResourceStatusValue;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateServiceRequest {
  name: string;
  description?: string | undefined;
  durationMinutes: number;
  price: number;
}

export type IUpdateServiceRequest = Partial<ICreateServiceRequest>;

export interface ISetProfessionalServicesRequest {
  serviceIds: string[];
}

export interface IProfessionalServiceLink {
  serviceId: string;
  serviceName: string;
  status: ResourceStatusValue;
}
