import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Task, slug } from '../../../models/task.model';
import { DueLabelPipe, dueState } from '../../../shared/pipes/dates';
import { LabelPipe } from '../../../shared/pipes/labels';
import { Avatar } from '../../../shared/ui/avatar';

/** Carte Kanban (présentationnelle). */
@Component({
  selector: 'app-task-card',
  imports: [Avatar, DueLabelPipe, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="top">
      <span class="badge" [class]="'priority-' + slug(task().priority)">{{ task().priority | label }}</span>
      @if (showProject() && task().project_name) {
        <span class="project" [style.--project]="'var(--project-' + task().project_color + ')'">
          <span class="project-dot" aria-hidden="true"></span>{{ task().project_name }}
        </span>
      }
    </div>

    <button type="button" class="title" (click)="open.emit(task())" (keydown)="onKeydown($event)"
            [attr.aria-label]="task().title + ', ' + (task().status | label) + ', priorité ' + (task().priority | label)
              + '. Entrée pour ouvrir, Alt + flèches pour changer de colonne.'">
      {{ task().title }}
    </button>

    @if (task().description) {
      <p class="description">{{ task().description }}</p>
    }

    <div class="meta">
      <span class="due" [class]="due()">
        <i class="bi" [class]="due() === 'overdue' ? 'bi-exclamation-circle' : 'bi-calendar4'" aria-hidden="true"></i>
        {{ task().status === 'Completed' ? 'Terminée' : (task().due_date | dueLabel) }}
      </span>

      @if (task().assignee_name) {
        <ui-avatar [name]="task().assignee_name!" [src]="task().assignee_avatar" [size]="24" />
      } @else {
        <span class="unassigned" title="Non assignée"><i class="bi bi-person-dash" aria-hidden="true"></i></span>
      }
    </div>
  `,
  styleUrl: './task-card.scss'
})
export class TaskCard {
  readonly task = input.required<Task>();
  readonly showProject = input(true);
  readonly open = output<Task>();
  /** Déplacement clavier : -1 colonne précédente, +1 colonne suivante. */
  readonly shift = output<{ task: Task; direction: -1 | 1 }>();

  protected readonly slug = slug;
  protected readonly due = computed(() =>
    dueState(this.task().due_date, this.task().status === 'Completed')
  );

  protected onKeydown(event: KeyboardEvent): void {
    if (event.altKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      event.preventDefault();
      this.shift.emit({ task: this.task(), direction: event.key === 'ArrowRight' ? 1 : -1 });
    }
  }
}
