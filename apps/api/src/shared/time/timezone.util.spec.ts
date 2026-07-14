import { minutesFromDbTime, weekdayInZone, zonedWallTimeToUtc } from './timezone.util';

const TZ = 'America/Sao_Paulo';

describe('timezone.util', () => {
  it('converte hora de parede de São Paulo para UTC (UTC-3)', () => {
    // 09:00 em São Paulo = 12:00 UTC (Brasil sem horário de verão desde 2019).
    const utc = zonedWallTimeToUtc('2026-07-15', 9 * 60, TZ);
    expect(utc.toISOString()).toBe('2026-07-15T12:00:00.000Z');
  });

  it('converte meia-noite local corretamente', () => {
    const utc = zonedWallTimeToUtc('2026-07-15', 0, TZ);
    expect(utc.toISOString()).toBe('2026-07-15T03:00:00.000Z');
  });

  it('calcula o dia da semana no fuso (quarta-feira)', () => {
    expect(weekdayInZone('2026-07-15', TZ)).toBe(3);
  });

  it('extrai minutos de um @db.Time (armazenado em UTC)', () => {
    const time = new Date(Date.UTC(1970, 0, 1, 14, 30));
    expect(minutesFromDbTime(time)).toBe(14 * 60 + 30);
  });
});
