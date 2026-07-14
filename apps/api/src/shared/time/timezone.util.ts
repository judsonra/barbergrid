/**
 * Utilidades de fuso horário. Horários de negócio (unidade, agenda, escala) são
 * expressos em horário local do tenant; agendamentos são persistidos em UTC.
 *
 * A conversão usa a Intl API (sem dependências), correta mesmo com mudanças de
 * offset/DST no fuso — não assume UTC-3 fixo.
 */

/** Offset (em ms) do fuso no instante dado: localTime - utcTime. */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(instant);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  // 'en-US' pode formatar meia-noite como hour 24; normaliza para 0.
  const hour = map['hour'] === 24 ? 0 : (map['hour'] ?? 0);
  const asUtc = Date.UTC(
    map['year'] ?? 1970,
    (map['month'] ?? 1) - 1,
    map['day'] ?? 1,
    hour,
    map['minute'] ?? 0,
    map['second'] ?? 0,
  );
  return asUtc - instant.getTime();
}

/**
 * Converte uma data/hora de parede (horário local do fuso) para o instante UTC.
 * @param dateISO data local no formato 'YYYY-MM-DD'
 * @param minutesOfDay minutos desde a meia-noite local (ex.: 9h30 = 570)
 */
export function zonedWallTimeToUtc(dateISO: string, minutesOfDay: number, timeZone: string): Date {
  const [year = 1970, month = 1, day = 1] = dateISO.split('-').map(Number);
  const hour = Math.floor(minutesOfDay / 60);
  const minute = minutesOfDay % 60;
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offset = timeZoneOffsetMs(new Date(naiveUtc), timeZone);
  return new Date(naiveUtc - offset);
}

/** Dia da semana (0=domingo..6=sábado) de uma data local no fuso. */
export function weekdayInZone(dateISO: string, timeZone: string): number {
  const utc = zonedWallTimeToUtc(dateISO, 12 * 60, timeZone);
  const label = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(utc);
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[label] ?? 0;
}

/** Minutos desde a meia-noite local de um `@db.Time`, que o Prisma expõe como Date em UTC. */
export function minutesFromDbTime(time: Date): number {
  return time.getUTCHours() * 60 + time.getUTCMinutes();
}

/** Data local (YYYY-MM-DD) de um instante UTC no fuso. */
export function utcToZonedDateISO(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
  // en-CA formata como 'YYYY-MM-DD'.
  return parts;
}
