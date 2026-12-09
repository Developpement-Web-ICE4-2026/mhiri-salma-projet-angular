import { Pipe, PipeTransform } from '@angular/core';

/*
 * Libellés français des valeurs stockées en base (les ENUM restent en
 * anglais côté API pour ne pas casser le contrat existant).
 */
export const STATUS_LABELS: Record<string, string> = {
  'To Do': 'À faire',
  'In Progress': 'En cours',
  'In Review': 'En revue',
  'Completed': 'Terminé'
};

export const PRIORITY_LABELS: Record<string, string> = {
  Low: 'Basse',
  Medium: 'Moyenne',
  High: 'Haute',
  Urgent: 'Urgente'
};

export const COLOR_LABELS: Record<string, string> = {
  sage: 'Vert',
  sand: 'Ambre',
  slate: 'Bleu',
  clay: 'Corail',
  plum: 'Framboise',
  ink: 'Encre'
};

export const label = (value: string | null | undefined): string =>
  value ? STATUS_LABELS[value] ?? PRIORITY_LABELS[value] ?? value : '';

/** {{ task.status | label }} -> « En cours » */
@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return label(value);
  }
}
