import {
  addDaysISO,
  formatTime,
  localMidnightUtc,
  startOfWeekISO,
  toDateISO,
} from './datetime.util';

describe('datetime.util (America/Sao_Paulo, UTC-3)', () => {
  it('localMidnightUtc converte meia-noite local para 03:00Z', () => {
    expect(localMidnightUtc('2026-07-15').toISOString()).toBe('2026-07-15T03:00:00.000Z');
  });

  it('toDateISO retorna a data local de um instante UTC', () => {
    // 02:00Z ainda é 23:00 do dia anterior em São Paulo.
    expect(toDateISO(new Date('2026-07-15T02:00:00.000Z'))).toBe('2026-07-14');
    expect(toDateISO(new Date('2026-07-15T12:00:00.000Z'))).toBe('2026-07-15');
  });

  it('formatTime formata a hora local', () => {
    expect(formatTime('2026-07-15T12:00:00.000Z')).toBe('09:00');
  });

  it('addDaysISO faz aritmética de calendário', () => {
    expect(addDaysISO('2026-07-31', 1)).toBe('2026-08-01');
    expect(addDaysISO('2026-07-15', -1)).toBe('2026-07-14');
  });

  it('startOfWeekISO retorna a segunda-feira da semana', () => {
    // 2026-07-15 é quarta → segunda é 2026-07-13.
    expect(startOfWeekISO('2026-07-15')).toBe('2026-07-13');
  });
});
