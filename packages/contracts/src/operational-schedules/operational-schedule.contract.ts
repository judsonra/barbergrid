import type { ResourceStatusValue } from '../units/unit.contract';

export interface IOperationalSchedule {
  id: string;
  unitId: string;
  unitName: string;
  displayName: string;
  description: string | null;
  status: ResourceStatusValue;
  activatedAt: string | null;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateOperationalScheduleRequest {
  unitId: string;
  displayName: string;
  description?: string | undefined;
}

export interface IUpdateOperationalScheduleRequest {
  displayName?: string | undefined;
  description?: string | undefined;
  unitId?: string | undefined;
}

export interface IScheduleUsage {
  limit: number;
  active: number;
  available: number;
}
