import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

import { DueFilter, TaskPriority } from '../../../models/task.model';
import { TaskWorkspace, WorkspaceFilters } from '../task-workspace/task-workspace';

/** Page /tasks : tableau global, filtres pilotés par l'URL. */
@Component({
  selector: 'app-task-list',
  imports: [TaskWorkspace],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <h1 class="page-title">{{ mine() ? 'Mes tâches' : 'Tableau' }}</h1>
      </header>

      <app-task-workspace [initialFilters]="filters()" [syncUrl]="true" />
    </div>
  `
})
export class TaskList {
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly filters = computed<Partial<WorkspaceFilters>>(() => {
    const params = this.params();
    const project = Number(params?.get('project'));

    return {
      search: params?.get('search') ?? '',
      project_id: Number.isInteger(project) && project > 0 ? project : null,
      priority: (params?.get('priority') ?? '') as TaskPriority | '',
      assignee: params?.get('assignee') ?? '',
      due: (params?.get('due') ?? '') as DueFilter
    };
  });

  protected readonly mine = computed(() => this.filters().assignee === 'me');
}
