import type { AppointmentStatusValue } from '@barbershop/contracts';

type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger';

const LABELS: Record<AppointmentStatusValue, string> = {
  SCHEDULED: 'Agendado',
  CONFIRMED: 'Confirmado',
  IN_PROGRESS: 'Em atendimento',
  COMPLETED: 'Concluído',
  CANCELED: 'Cancelado',
  NO_SHOW: 'Não compareceu',
};

const SEVERITIES: Record<AppointmentStatusValue, TagSeverity> = {
  SCHEDULED: 'info',
  CONFIRMED: 'success',
  IN_PROGRESS: 'warn',
  COMPLETED: 'secondary',
  CANCELED: 'danger',
  NO_SHOW: 'danger',
};

export function appointmentStatusLabel(status: AppointmentStatusValue): string {
  return LABELS[status];
}

export function appointmentStatusSeverity(status: AppointmentStatusValue): TagSeverity {
  return SEVERITIES[status];
}
