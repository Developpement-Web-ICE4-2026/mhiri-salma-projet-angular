import {
  ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { errorMessage } from '../../core/services/toast.service';
import { Activity, DashboardStats } from '../../models/activity.model';
import { TASK_STATUSES, Task, slug } from '../../models/task.model';
import { DueLabelPipe, TimeAgoPipe, dueState } from '../../shared/pipes/dates';
import { LabelPipe, label } from '../../shared/pipes/labels';
import { Avatar } from '../../shared/ui/avatar';
import { EmptyState } from '../../shared/ui/empty-state';

/** Rampe séquentielle (violet clair -> profond) : le statut est un ordre, pas une catégorie. */
const STATUS_RAMP = ['#d9cfff', '#a98bff', '#8b3dff', '#4b1fa8'];

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Avatar, EmptyState, DueLabelPipe, TimeAgoPipe, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {
  private readonly workspace = inject(WorkspaceService);
  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly stats = signal<DashboardStats | null>(null);
  protected readonly focus = signal<Task[]>([]);
  protected readonly activity = signal<Activity[]>([]);
  protected readonly projects = computed(() =>
    [...this.projectService.projects()].sort((a, b) => b.task_count - a.task_count).slice(0, 5)
  );
  protected readonly hoveredDay = signal<number | null>(null);

  protected readonly slug = slug;
  protected readonly dueState = dueState;

  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const name = this.auth.currentUser()?.name.split(' ')[0] ?? '';
    const part = hour < 18 ? 'Bonjour' : 'Bonsoir';
    return `${part}, ${name}.`;
  });


  protected readonly openTasks = computed(() => {
    const totals = this.stats()?.totals;
    return totals ? totals.total - totals.completed : 0;
  });

  /** Barres des 14 derniers jours (hauteur relative au maximum). */
  protected readonly trend = computed(() => {
    const series = this.stats()?.completion_trend ?? [];
    const max = Math.max(1, ...series.map(point => point.value));

    return {
      max,
      total: series.reduce((sum, point) => sum + point.value, 0),
      bars: series.map(point => {
        const date = new Date(`${point.day}T12:00:00`);
        return {
          ...point,
          height: (point.value / max) * 100,
          short: date.toLocaleDateString('fr-FR', { day: 'numeric' }),
          long: date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
        };
      })
    };
  });

  /** Répartition par statut, dans l'ordre du flux de travail. */
  protected readonly workflow = computed(() => {
    const byStatus = this.stats()?.by_status ?? [];

    return TASK_STATUSES.map((status, index) => {
      const value = byStatus.find(row => row.label === status)?.value ?? 0;
      return { status, name: label(status), value, color: STATUS_RAMP[index] };
    });
  });

  protected readonly maxWorkload = computed(() =>
    Math.max(1, ...(this.stats()?.workload ?? []).map(person => person.open_tasks))
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      stats: this.workspace.getDashboard(),
      focus: this.taskService.getTasks({ assignee: 'me', sort: 'due' }),
      activity: this.workspace.getActivities(undefined, 8),
      projects: this.projectService.getProjects()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ stats, focus, activity }) => {
          this.stats.set(stats);
          this.focus.set(focus.filter(task => task.status !== 'Completed').slice(0, 5));
          this.activity.set(activity);
          this.loading.set(false);
        },
      error: error => {
        this.error.set(errorMessage(error, 'La vue d’ensemble n’a pas pu être chargée.'));
        this.loading.set(false);
      }
    });
  }
}
