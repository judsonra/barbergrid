export type ResourceStatusValue = 'ACTIVE' | 'INACTIVE';

export interface IUnit {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  status: ResourceStatusValue;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateUnitRequest {
  name: string;
  address?: string | undefined;
  phone?: string | undefined;
}

export type IUpdateUnitRequest = Partial<ICreateUnitRequest>;
