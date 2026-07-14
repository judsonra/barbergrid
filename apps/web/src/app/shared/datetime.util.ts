import { environment } from '../../environments/environment';

const TZ = environment.timeZone;

/** Offset (ms) do fuso no instante dado: localTime - utcTime. */
function timeZoneOffsetMs(instant: Date): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const map: Record<string, number> = {};
  for (const part of dtf.formatToParts(instant)) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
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

/** Converte a meia-noite local de uma data (YYYY-MM-DD) no fuso do tenant para UTC. */
export function localMidnightUtc(dateISO: string): Date {
  const [year = 1970, month = 1, day = 1] = dateISO.split('-').map(Number);
  const naiveUtc = Date.UTC(year, month - 1, day);
  return new Date(naiveUtc - timeZoneOffsetMs(new Date(naiveUtc)));
}

/** Data local (YYYY-MM-DD) de um instante no fuso do tenant. */
export function toDateISO(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** Hora local 'HH:MM' de um instante ISO no fuso do tenant. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Data local 'dd/mm/aaaa' de um instante ISO. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

/** Data e hora local 'dd/mm/aaaa HH:MM'. */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

/** Adiciona dias a uma data YYYY-MM-DD (aritmética de calendário simples). */
export function addDaysISO(dateISO: string, days: number): string {
  const [year = 1970, month = 1, day = 1] = dateISO.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana que contém a data (YYYY-MM-DD). */
export function startOfWeekISO(dateISO: string): string {
  const midday = localMidnightUtc(dateISO);
  const weekdayLabel = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(
    midday,
  );
  const order: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const offset = order[weekdayLabel] ?? 0;
  return addDaysISO(dateISO, -offset);
}
