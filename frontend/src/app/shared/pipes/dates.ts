import { Pipe, PipeTransform } from '@angular/core';

const DAY = 86_400_000;
const LOCALE = 'fr-FR';

/** "2026-12-09" ou ISO -> minuit local, sans décalage de fuseau. */
export const toLocalDate = (value: string): Date => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
};

const today = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

export const daysUntil = (value: string): number =>
  Math.round((toLocalDate(value).getTime() - today().getTime()) / DAY);

export type DueState = 'overdue' | 'today' | 'soon' | 'later' | 'none';

export const dueState = (value: string | null, completed = false): DueState => {
  if (!value) return 'none';
  if (completed) return 'later';

  const days = daysUntil(value);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= 3) return 'soon';
  return 'later';
};

/** Échéance lisible : « Aujourd'hui », « Demain », « Dans 5 j », « 3 j de retard », « 24 déc. ». */
@Pipe({ name: 'dueLabel' })
export class DueLabelPipe implements PipeTransform {
  transform(value: string | null): string {
    if (!value) return 'Sans échéance';

    const days = daysUntil(value);
    if (days === 0) return "Aujourd'hui";
    if (days === 1) return 'Demain';
    if (days === -1) return 'Hier';
    if (days < 0) return `${-days} j de retard`;
    if (days <= 7) return `Dans ${days} j`;

    return toLocalDate(value).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  }
}

/** Événement passé : « à l'instant », « il y a 5 min », « hier », « il y a 3 j »… */
@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  transform(value: string | null): string {
    if (!value) return '';

    const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
    if (seconds < 60) return "à l'instant";
    if (seconds < 3600) return `il y a ${Math.floor(seconds / 60)} min`;
    if (seconds < 86_400) return `il y a ${Math.floor(seconds / 3600)} h`;
    if (seconds < 7 * 86_400) {
      const days = Math.floor(seconds / 86_400);
      return days === 1 ? 'hier' : `il y a ${days} j`;
    }

    return new Date(value).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  }
}

/** Date longue : « 24 décembre 2026 ». */
@Pipe({ name: 'longDate' })
export class LongDatePipe implements PipeTransform {
  transform(value: string | null): string {
    return value
      ? toLocalDate(value).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
      : '—';
  }
}
