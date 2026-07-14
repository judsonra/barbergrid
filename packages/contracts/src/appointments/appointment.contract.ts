export type AppointmentStatusValue =
  'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW';

export interface IAppointment {
  id: string;
  unitId: string;
  operationalScheduleId: string;
  operationalScheduleName: string;
  professionalId: string | null;
  professionalName: string | null;
  customerId: string;
  customerName: string;
  serviceId: string;
  serviceName: string;
  startAt: string; // ISO UTC
  endAt: string;
  status: AppointmentStatusValue;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateAppointmentRequest {
  operationalScheduleId: string;
  customerId: string;
  serviceId: string;
  startAt: string; // ISO
  professionalId?: string | undefined;
  notes?: string | undefined;
}

export interface IRescheduleAppointmentRequest {
  startAt: string; // ISO
  operationalScheduleId?: string | undefined;
  professionalId?: string | undefined;
}

export interface IListAppointmentsQuery {
  from: string; // ISO
  to: string; // ISO
  operationalScheduleId?: string;
  professionalId?: string;
  unitId?: string;
}
