export const NOTIFICATION_CONTRACT_VERSION = 1 as const;

export const NOTIFICATION_QUEUES = {
  email: 'notification.email',
  reminder: 'notification.reminder',
  emailDeadLetter: 'notification.email.dead-letter',
  reminderDeadLetter: 'notification.reminder.dead-letter',
} as const;

export type AppointmentNotificationEventType =
  'APPOINTMENT_CREATED' | 'APPOINTMENT_RESCHEDULED' | 'APPOINTMENT_CANCELED';

export interface IAppointmentNotificationSnapshot {
  customerName: string;
  customerEmail: string;
  serviceName: string;
  unitName: string;
  professionalName: string | null;
  operationalScheduleName: string;
  startAt: string;
  endAt: string;
  timeZone: string;
}

export interface IAppointmentNotificationEvent {
  version: typeof NOTIFICATION_CONTRACT_VERSION;
  eventId: string;
  tenantId: string;
  appointmentId: string;
  type: AppointmentNotificationEventType;
  occurredAt: string;
  snapshot: IAppointmentNotificationSnapshot;
}

export type IEmailNotificationJob = IAppointmentNotificationEvent;

export interface IReminderNotificationJob {
  version: typeof NOTIFICATION_CONTRACT_VERSION;
  eventId: string;
  tenantId: string;
  appointmentId: string;
  expectedStartAt: string;
  snapshot: IAppointmentNotificationSnapshot;
}

export interface IDeadLetterJob<T = unknown> {
  sourceQueue: string;
  sourceJobId: string | undefined;
  failedAt: string;
  attemptsMade: number;
  error: string;
  payload: T;
}

export function reminderJobId(appointmentId: string): string {
  return `appointment-reminder-${appointmentId}`;
}
