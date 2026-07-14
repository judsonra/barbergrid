export interface IInterval {
  start: Date;
  end: Date;
}

/** Verdadeiro se dois intervalos [start, end) se sobrepõem. */
export function intervalsOverlap(a: IInterval, b: IInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Subtrai os intervalos ocupados (`busy`) de uma janela, retornando os
 * sub-intervalos livres restantes. Ignora resultados vazios/invertidos.
 */
export function subtractBusy(window: IInterval, busy: IInterval[]): IInterval[] {
  const relevant = busy
    .filter((b) => intervalsOverlap(window, b))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const free: IInterval[] = [];
  let cursor = window.start;

  for (const b of relevant) {
    if (b.start > cursor) {
      free.push({ start: cursor, end: b.start });
    }
    if (b.end > cursor) {
      cursor = b.end;
    }
  }

  if (cursor < window.end) {
    free.push({ start: cursor, end: window.end });
  }

  return free.filter((interval) => interval.start < interval.end);
}
