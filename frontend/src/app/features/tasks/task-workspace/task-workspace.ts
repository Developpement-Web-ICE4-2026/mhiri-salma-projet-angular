import {
  ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal,
  untracked
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList, CdkDropListGroup,
  moveItemInArray, transferArrayItem
} from '@angular/cdk/drag-drop';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { ProjectService } from '../../../core/services/project.service';
import { TaskService } from '../../../core/services/task.service';
import { ToastService, errorMessage } from '../../../core/services/toast.service';
import {
  DueFilter, TASK_PRIORITIES, TASK_STATUSES, Task, TaskFilters, TaskPriority, TaskStatus, slug
} from '../../../models/task.model';
import { DueLabelPipe, dueState } from '../../../shared/pipes/dates';
import { LabelPipe, label } from '../../../shared/pipes/labels';
import { Avatar } from '../../../shared/ui/avatar';
import { EmptyState } from '../../../shared/ui/empty-state';
import { TaskCard } from '../task-card/task-card';
import { TaskDraft, TaskForm } from '../task-form/task-form';

type View = 'board' | 'list';
type Columns = Record<TaskStatus, Task[]>;

export interface WorkspaceFilters {
  search: string;
  project_id: number | null;
  priority: TaskPriority | '';
  assignee: string;
  due: DueFilter;
}

const EMPTY_FILTERS: WorkspaceFilters = {
  search: '', project_id: null, priority: '', assignee: '', due: ''
};

/**
 * Espace de travail des tâches : filtres, vue Kanban (glisser-déposer
 * persisté), vue liste et panneau d'édition. Utilisé sur /tasks et dans
 * la page d'un projet (projectId imposé).
 */
@Component({
  selector: 'app-task-workspace',
  imports: [
    FormsModule, CdkDropListGroup, CdkDropList, CdkDrag, CdkDragPlaceholder,
    TaskCard, TaskForm, EmptyState, Avatar, DueLabelPipe, LabelPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-workspace.html',
  styleUrl: './task-workspace.scss'
})
export class TaskWorkspace {
  private readonly taskService = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly projects = inject(ProjectService);

  /** Projet imposé (page projet). */
  readonly projectId = input<number | null>(null);
  /** Filtres initiaux (lus depuis l'URL sur /tasks). */
  readonly initialFilters = input<Partial<WorkspaceFilters>>({});
  /** Reflète les filtres dans l'URL (page /tasks uniquement). */
  readonly syncUrl = input(false);
  /** Émis après toute modification (rafraîchir les statistiques du projet). */
  readonly changed = output<void>();

  protected readonly statuses = TASK_STATUSES;
  protected readonly priorities = TASK_PRIORITIES;
  protected readonly slug = slug;
  protected readonly dueState = dueState;

  protected readonly view = signal<View>('board');
  protected readonly filters = signal<WorkspaceFilters>({ ...EMPTY_FILTERS });
  protected readonly sort = signal<'position' | 'due' | 'priority' | 'recent'>('due');

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly tasks = signal<Task[]>([]);
  protected readonly columns = signal<Columns>(this.group([]));
  protected readonly draft = signal<TaskDraft | null>(null);
  protected readonly announcement = signal('');

  private readonly reload = signal(0);

  protected readonly activeFilterCount = computed(() => {
    const f = this.filters();
    return [f.search, f.project_id && !this.projectId(), f.priority, f.assignee, f.due].filter(Boolean).length;
  });

  /** Membres sélectionnables dans le filtre « Assignee ». */
  protected readonly people = computed(() => {
    const scope = this.projectId() ?? this.filters().project_id;
    const projects = this.projects.projects().filter(p => !scope || p.id === scope);
    const byId = new Map<number, string>();

    for (const project of projects) {
      for (const member of project.members) byId.set(member.id, member.name);
    }

    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly sortedList = computed(() => {
    const list = [...this.tasks()];
    const order = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

    switch (this.sort()) {
      case 'due':
        return list.sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));
      case 'priority':
        return list.sort((a, b) => order[a.priority] - order[b.priority]);
      case 'recent':
        return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
      default:
        return list;
    }
  });

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Filtres venant de l'URL (lien de la barre latérale, recherche globale…)
    effect(() => {
      const incoming = { ...EMPTY_FILTERS, ...this.initialFilters() };
      const current = untracked(() => this.filters());

      if (JSON.stringify(incoming) !== JSON.stringify(current)) {
        this.filters.set(incoming);
      }
    });

    // Chargement : relancé quand les filtres changent (recherche temporisée)
    const query = computed(() => ({ filters: this.filters(), project: this.projectId(), tick: this.reload() }));

    toObservable(query)
      .pipe(
        map(q => ({ ...q, key: JSON.stringify(q) })),
        distinctUntilChanged((a, b) => a.key === b.key),
        debounceTime(180),
        tap(() => this.error.set('')),
        switchMap(({ filters, project }) => {
          const params: TaskFilters = {
            search: filters.search.trim(),
            project_id: project ?? filters.project_id,
            priority: filters.priority,
            assignee: filters.assignee,
            due: filters.due,
            sort: 'position'
          };

          return this.taskService.getTasks(params).pipe(
            catchError(error => {
              this.error.set(errorMessage(error, 'Impossible de charger les tâches.'));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe(tasks => {
        this.loading.set(false);
        if (tasks) this.setTasks(tasks);
      });

    // Filtres -> URL (partageable, survit au rafraîchissement), temporisé
    toObservable(this.filters)
      .pipe(debounceTime(400), takeUntilDestroyed(destroyRef))
      .subscribe(f => {
        if (!this.syncUrl()) return;

        this.router.navigate([], {
          replaceUrl: true,
          queryParams: {
            search: f.search || null,
            project: f.project_id || null,
            priority: f.priority || null,
            assignee: f.assignee || null,
            due: f.due || null
          }
        });
      });
  }

  // ---- Filtres ------------------------------------------------------------

  protected setFilter<K extends keyof WorkspaceFilters>(key: K, value: WorkspaceFilters[K]): void {
    this.filters.update(current => ({ ...current, [key]: value }));
  }

  protected clearFilters(): void {
    this.filters.set({ ...EMPTY_FILTERS });
  }

  protected retry(): void {
    this.loading.set(true);
    this.reload.update(n => n + 1);
  }

  // ---- Glisser-déposer ----------------------------------------------------

  protected drop(event: CdkDragDrop<Task[], Task[], Task>): void {
    const target = event.container.id as TaskStatus;
    const source = event.previousContainer.id as TaskStatus;

    if (source === target && event.previousIndex === event.currentIndex) {
      return;
    }

    const snapshot = this.columns();
    const next = this.cloneColumns(snapshot);

    if (source === target) {
      moveItemInArray(next[target], event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(next[source], next[target], event.previousIndex, event.currentIndex);
    }

    this.persistMove(event.item.data, target, next, snapshot);
  }

  /** Alternative clavier au glisser-déposer (Alt + flèches). */
  protected shift({ task, direction }: { task: Task; direction: -1 | 1 }): void {
    const index = TASK_STATUSES.indexOf(task.status) + direction;
    const target = TASK_STATUSES[index];
    if (!target) return;

    const snapshot = this.columns();
    const next = this.cloneColumns(snapshot);
    next[task.status] = next[task.status].filter(item => item.id !== task.id);
    next[target] = [...next[target], task];

    this.persistMove(task, target, next, snapshot);
  }

  /** Mise à jour optimiste puis persistance ; restauration en cas d'échec. */
  private persistMove(task: Task, target: TaskStatus, next: Columns, snapshot: Columns): void {
    const moved = { ...task, status: target };
    next[target] = next[target].map(item => (item.id === task.id ? moved : item));
    this.applyColumns(next);

    const orderedIds = next[target].map(item => item.id);
    if (task.status !== target) {
      this.announcement.set(`« ${task.title} » déplacée vers ${label(target)}.`);
    }

    this.taskService.moveTask(task.id, target, orderedIds).subscribe({
      next: saved => {
        this.patchTask(saved);
        this.changed.emit();
      },
      error: error => {
        this.applyColumns(snapshot);
        this.toast.error(errorMessage(error, 'La tâche n’a pas pu être déplacée.'));
      }
    });
  }

  // ---- Panneau ------------------------------------------------------------

  protected openNew(status: TaskStatus = 'To Do'): void {
    this.draft.set({ task: null, status, projectId: this.projectId() ?? this.filters().project_id });
  }

  protected openTask(task: Task): void {
    this.draft.set({ task });
  }

  protected onSaved(task: Task): void {
    this.draft.set(null);
    const exists = this.tasks().some(item => item.id === task.id);

    if (exists) {
      this.patchTask(task);
    } else {
      this.setTasks([...this.tasks(), task]);
    }

    // Les filtres actifs peuvent exclure la tâche : rechargement silencieux
    this.reload.update(n => n + 1);
    this.changed.emit();
    this.projects.refresh();
  }

  protected onDeleted(id: number): void {
    this.draft.set(null);
    this.setTasks(this.tasks().filter(task => task.id !== id));
    this.changed.emit();
    this.projects.refresh();
  }

  protected isMine(task: Task): boolean {
    return task.assignee_id === this.auth.currentUser()?.id;
  }

  // ---- État interne -------------------------------------------------------

  private setTasks(tasks: Task[]): void {
    this.tasks.set(tasks);
    this.columns.set(this.group(tasks));
  }

  private patchTask(task: Task): void {
    this.tasks.update(list => list.map(item => (item.id === task.id ? task : item)));
    this.columns.update(columns => {
      const next = this.cloneColumns(columns);
      for (const status of TASK_STATUSES) {
        next[status] = next[status].map(item => (item.id === task.id ? task : item));
      }
      return next;
    });
  }

  private applyColumns(columns: Columns): void {
    this.columns.set(columns);
    this.tasks.set(TASK_STATUSES.flatMap(status => columns[status]));
  }

  private group(tasks: Task[]): Columns {
    const columns = this.emptyColumns();
    for (const task of [...tasks].sort((a, b) => a.position - b.position)) {
      columns[task.status].push(task);
    }
    return columns;
  }

  private cloneColumns(columns: Columns): Columns {
    const copy = this.emptyColumns();
    for (const status of TASK_STATUSES) copy[status] = [...columns[status]];
    return copy;
  }

  private emptyColumns(): Columns {
    return { 'To Do': [], 'In Progress': [], 'In Review': [], 'Completed': [] };
  }
}
