import type { IAppointmentNotificationSnapshot } from '@barbershop/contracts';
import { renderNotification } from './notification-templates';

const snapshot: IAppointmentNotificationSnapshot = {
  customerName: 'João <Silva>',
  customerEmail: 'joao@example.com',
  serviceName: 'Corte & barba',
  unitName: 'Centro',
  professionalName: 'Carlos',
  operationalScheduleName: 'Cadeira 1',
  startAt: '2026-07-20T12:00:00.000Z',
  endAt: '2026-07-20T13:00:00.000Z',
  timeZone: 'America/Sao_Paulo',
};

describe('renderNotification', () => {
  it.each([
    ['APPOINTMENT_CREATED', 'Agendamento confirmado'],
    ['APPOINTMENT_RESCHEDULED', 'Agendamento alterado'],
    ['APPOINTMENT_CANCELED', 'Agendamento cancelado'],
    ['APPOINTMENT_REMINDER', 'Lembrete de agendamento'],
  ] as const)('renders %s in text and HTML', (type, subject) => {
    const result = renderNotification(type, snapshot);

    expect(result.to).toBe(snapshot.customerEmail);
    expect(result.subject).toBe(subject);
    expect(result.text).toContain('segunda-feira, 20 de julho de 2026 às 09:00');
    expect(result.html).toContain('João &lt;Silva&gt;');
    expect(result.html).toContain('Corte &amp; barba');
  });
});
