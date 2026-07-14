export interface IScheduleAssignment {
  id: string;
  operationalScheduleId: string;
  professionalId: string;
  professionalName: string;
  weekday: number;
  startTime: string; // 'HH:MM'
  endTime: string; // 'HH:MM'
  startDate: string | null; // 'YYYY-MM-DD'
  endDate: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface ICreateScheduleAssignmentRequest {
  professionalId: string;
  weekday: number; // 0=domingo .. 6=sábado
  startTime: string; // 'HH:MM'
  endTime: string; // 'HH:MM'
  startDate?: string | undefined; // 'YYYY-MM-DD'
  endDate?: string | undefined;
}

export interface IScheduleBlock {
  id: string;
  operationalScheduleId: string;
  reason: string | null;
  startAt: string; // ISO UTC
  endAt: string;
}

export interface ICreateScheduleBlockRequest {
  reason?: string | undefined;
  startAt: string; // ISO
  endAt: string;
}

/** Janela de disponibilidade de uma agenda em uma data (instantes em UTC). */
export interface IAvailabilityWindow {
  startAt: string; // ISO UTC
  endAt: string;
  professionalId: string;
  professionalName: string;
}

export interface IAvailabilityResponse {
  operationalScheduleId: string;
  date: string; // 'YYYY-MM-DD'
  timeZone: string;
  windows: IAvailabilityWindow[];
}

/** Horário candidato para agendamento de um serviço (instantes em UTC). */
export interface ISlot {
  startAt: string; // ISO UTC
  endAt: string;
  professionalId: string;
  professionalName: string;
}

export interface ISlotsResponse {
  operationalScheduleId: string;
  serviceId: string;
  date: string;
  timeZone: string;
  slots: ISlot[];
}
