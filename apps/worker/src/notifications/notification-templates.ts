import type {
  AppointmentNotificationEventType,
  IAppointmentNotificationSnapshot,
} from '@barbershop/contracts';
import type { ISendNotification } from './notification-provider';

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
    };
    return entities[char] ?? char;
  });
}

function formattedStart(snapshot: IAppointmentNotificationSnapshot): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: snapshot.timeZone,
  }).format(new Date(snapshot.startAt));
}

function details(snapshot: IAppointmentNotificationSnapshot): string[] {
  return [
    `Serviço: ${snapshot.serviceName}`,
    `Data e horário: ${formattedStart(snapshot)}`,
    `Unidade: ${snapshot.unitName}`,
    `Agenda: ${snapshot.operationalScheduleName}`,
    ...(snapshot.professionalName ? [`Profissional: ${snapshot.professionalName}`] : []),
  ];
}

const copy: Record<AppointmentNotificationEventType | 'APPOINTMENT_REMINDER', [string, string]> = {
  APPOINTMENT_CREATED: ['Agendamento confirmado', 'Seu agendamento foi realizado.'],
  APPOINTMENT_RESCHEDULED: ['Agendamento alterado', 'Seu agendamento foi alterado.'],
  APPOINTMENT_CANCELED: ['Agendamento cancelado', 'Seu agendamento foi cancelado.'],
  APPOINTMENT_REMINDER: ['Lembrete de agendamento', 'Este é um lembrete do seu agendamento.'],
};

export function renderNotification(
  type: AppointmentNotificationEventType | 'APPOINTMENT_REMINDER',
  snapshot: IAppointmentNotificationSnapshot,
): ISendNotification {
  const [subject, intro] = copy[type];
  const lines = details(snapshot);
  const text = [`Olá, ${snapshot.customerName}!`, '', intro, '', ...lines].join('\n');
  const htmlLines = lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
  return {
    to: snapshot.customerEmail,
    subject,
    text,
    html: `<p>Olá, ${escapeHtml(snapshot.customerName)}!</p><p>${intro}</p><ul>${htmlLines}</ul>`,
  };
}
