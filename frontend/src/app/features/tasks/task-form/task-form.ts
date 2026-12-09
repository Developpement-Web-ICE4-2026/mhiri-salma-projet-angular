import {
  ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../../../core/services/auth.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { ProjectService } from '../../../core/services/project.service';
import { TaskService } from '../../../core/services/task.service';
import { ToastService, errorMessage } from '../../../core/services/toast.service';
import {
  TASK_PRIORITIES, TASK_STATUSES, Task, TaskPayload, TaskPriority, TaskStatus
} from '../../../models/task.model';
import { LongDatePipe, TimeAgoPipe } from '../../../shared/pipes/dates';
import { LabelPipe } from '../../../shared/pipes/labels';
import { Dialog } from '../../../shared/ui/dialog';

export interface TaskDraft {
  /** null = création */
  task: Task | null;
  status?: TaskStatus;
  projectId?: number | null;
}

/** Panneau latéral de création / édition d'une tâche. */
@Component({
  selector: 'app-task-form',
  imports: [ReactiveFormsModule, Dialog, LongDatePipe, TimeAgoPipe, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-form.html',
  styleUrl: './task-form.scss'
})
export class TaskForm {
  private readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly auth = inject(AuthService);
  protected readonly projects = inject(ProjectService);

  readonly draft = input<TaskDraft | null>(null);
  /** Projet imposé (page projet) : le sélecteur est masqué. */
  readonly lockedProjectId = input<number | null>(null);

  readonly saved = output<Task>();
  readonly deleted = output<number>();
  readonly closed = output<void>();

  protected readonly statuses = TASK_STATUSES;
  protected readonly priorities = TASK_PRIORITIES;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly form = inject(FormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: [''],
    status: ['To Do' as TaskStatus, Validators.required],
    priority: ['Medium' as TaskPriority, Validators.required],
    due_date: [''],
    project_id: [null as number | null],
    assignee_id: [null as number | null]
  });

  protected readonly editing = computed(() => this.draft()?.task ?? null);

  private readonly projectId = toSignal(this.form.controls.project_id.valueChanges, { initialValue: null });

  /** Assignables : membres du projet choisi, ou soi-même pour une tâche personnelle. */
  protected readonly assignees = computed(() => {
    const id = Number(this.projectId()) || null;
    const project = this.projects.projects().find(item => item.id === id);
    const me = this.auth.currentUser();

    if (project) {
      return project.members.map(member => ({ id: member.id, name: member.name }));
    }

    return me ? [{ id: me.id, name: me.name }] : [];
  });

  constructor() {
    // Initialise le formulaire à chaque ouverture
    effect(() => {
      const draft = this.draft();
      if (!draft) return;

      untracked(() => {
        const task = draft.task;
        this.submitted.set(false);
        this.form.reset({
          title: task?.title ?? '',
          description: task?.description ?? '',
          status: task?.status ?? draft.status ?? 'To Do',
          priority: task?.priority ?? 'Medium',
          due_date: task?.due_date ?? '',
          project_id: task ? task.project_id : (this.lockedProjectId() ?? draft.projectId ?? null),
          assignee_id: task?.assignee_id ?? null
        });
      });
    });

    // L'assigné doit rester valide quand le projet change
    effect(() => {
      const allowed = this.assignees().map(member => member.id);
      const current = untracked(() => this.form.controls.assignee_id.value);

      if (current && !allowed.includes(Number(current))) {
        untracked(() => this.form.controls.assignee_id.setValue(null));
      }
    });
  }

  protected get titleInvalid(): boolean {
    const control = this.form.controls.title;
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);

    if (this.form.invalid || this.saving()) {
      return;
    }

    const value = this.form.getRawValue();
    const payload: TaskPayload = {
      title: value.title!.trim(),
      description: value.description?.trim() || null,
      status: value.status!,
      priority: value.priority!,
      due_date: value.due_date || null,
      project_id: value.project_id ? Number(value.project_id) : null,
      assignee_id: value.assignee_id ? Number(value.assignee_id) : null
    };

    const current = this.editing();
    const request = current
      ? this.tasks.updateTask(current.id, payload)
      : this.tasks.createTask(payload);

    this.saving.set(true);
    request.subscribe({
      next: task => {
        this.saving.set(false);
        this.toast.success(current ? 'Tâche mise à jour.' : 'Tâche créée.');
        this.saved.emit(task);
      },
      error: error => {
        this.saving.set(false);
        this.toast.error(errorMessage(error, 'Impossible d’enregistrer la tâche.'));
      }
    });
  }

  protected async remove(): Promise<void> {
    const task = this.editing();
    if (!task) return;

    const confirmed = await this.confirm.ask({
      title: 'Supprimer cette tâche ?',
      message: `« ${task.title} » sera définitivement supprimée. Cette action est irréversible.`,
      confirmLabel: 'Supprimer la tâche',
      danger: true
    });

    if (!confirmed) return;

    this.tasks.deleteTask(task.id).subscribe({
      next: () => {
        this.toast.success('Tâche supprimée.');
        this.deleted.emit(task.id);
      },
      error: error => this.toast.error(errorMessage(error, 'Impossible de supprimer la tâche.'))
    });
  }
}
