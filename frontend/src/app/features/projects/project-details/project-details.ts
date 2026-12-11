import {
  ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';

import { AuthService } from '../../../core/services/auth.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { ProjectService } from '../../../core/services/project.service';
import { ToastService, errorMessage } from '../../../core/services/toast.service';
import { WorkspaceService } from '../../../core/services/workspace.service';
import { Activity } from '../../../models/activity.model';
import { Project } from '../../../models/project.model';
import { User } from '../../../models/user.model';
import { LongDatePipe, TimeAgoPipe } from '../../../shared/pipes/dates';
import { Avatar } from '../../../shared/ui/avatar';
import { EmptyState } from '../../../shared/ui/empty-state';
import { TaskWorkspace } from '../../tasks/task-workspace/task-workspace';
import { ProjectForm } from '../project-form/project-form';

type Tab = 'board' | 'members' | 'activity';

@Component({
  selector: 'app-project-details',
  imports: [
    RouterLink, FormsModule, Avatar, EmptyState, TaskWorkspace, ProjectForm, LongDatePipe, TimeAgoPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-details.html',
  styleUrl: './project-details.scss'
})
export class ProjectDetails {
  private readonly service = inject(ProjectService);
  private readonly workspace = inject(WorkspaceService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  /** Paramètre de route :id (liaison automatique du routeur). */
  readonly id = input.required<string>();
  protected readonly projectId = computed(() => Number(this.id()));

  protected readonly project = signal<Project | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('board');
  protected readonly editing = signal(false);
  protected readonly activity = signal<Activity[]>([]);

  protected readonly inviteEmail = signal('');
  protected readonly inviting = signal(false);
  private readonly refreshTick = signal(0);

  private readonly candidateUsers = toSignal(
    toObservable(computed(() => ({ tab: this.tab(), term: this.inviteEmail().trim() }))).pipe(
      filter(query => query.tab === 'members'),
      map(query => query.term),
      debounceTime(200),
      distinctUntilChanged(),
      switchMap(term => this.workspace.searchUsers(term).pipe(catchError(() => of([] as User[]))))
    ),
    { initialValue: [] as User[] }
  );

  protected readonly suggestions = computed(() => {
    const members = new Set(this.project()?.members.map(member => member.id));
    return this.candidateUsers().filter(user => !members.has(user.id)).slice(0, 8);
  });

  protected readonly isOwner = computed(() => this.project()?.my_role === 'owner');
  protected readonly myId = computed(() => this.auth.currentUser()?.id);

  constructor() {
    let lastId: number | null = null;

    toObservable(computed(() => ({ id: this.projectId(), tick: this.refreshTick() })))
      .pipe(
        tap(({ id }) => {
          const idChanged = id !== lastId;
          lastId = id;
          if (idChanged) {
            this.tab.set('board');
            this.loading.set(true);
          }
          this.error.set('');
        }),
        switchMap(({ id }) => {
          if (!Number.isInteger(id) || id <= 0) {
            this.error.set('Ce projet n’existe pas.');
            this.loading.set(false);
            return of(null);
          }

          return this.service.getProject(id).pipe(
            catchError(error => {
              this.error.set(
                error?.status === 404 ? 'Ce projet n’existe pas ou vous n’en êtes pas membre.' : errorMessage(error)
              );
              this.loading.set(false);
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(project => {
        if (project) {
          this.project.set(project);
          this.loading.set(false);
        }
      });
  }

  protected refresh(): void {
    this.refreshTick.update(n => n + 1);
    if (this.tab() === 'activity') this.loadActivity();
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    if (tab === 'activity') this.loadActivity();
  }

  private loadActivity(): void {
    this.workspace
      .getActivities(this.projectId(), 40)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: items => this.activity.set(items),
        error: () => this.activity.set([])
      });
  }

  protected onInviteInput(value: string): void {
    this.inviteEmail.set(value);
  }

  protected invite(): void {
    const email = this.inviteEmail().trim();
    if (!email || this.inviting()) return;

    this.inviting.set(true);
    this.service.addMember(this.projectId(), email).subscribe({
      next: members => {
        this.inviting.set(false);
        this.inviteEmail.set('');
        this.project.update(project => (project ? { ...project, members, member_count: members.length } : project));
        this.toast.success('Membre ajouté au projet.');
        this.service.refresh();
      },
      error: error => {
        this.inviting.set(false);
        this.toast.error(errorMessage(error, 'Impossible d’ajouter ce membre.'));
      }
    });
  }

  protected async removeMember(memberId: number, name: string): Promise<void> {
    const leaving = memberId === this.myId();
    const confirmed = await this.confirm.ask({
      title: leaving ? 'Quitter ce projet ?' : `Retirer ${name} ?`,
      message: leaving
        ? 'Vous perdrez l’accès à ses tâches. Vos tâches assignées seront libérées.'
        : `${name} perdra l’accès au projet. Ses tâches seront libérées.`,
      confirmLabel: leaving ? 'Quitter le projet' : 'Retirer le membre',
      danger: true
    });
    if (!confirmed) return;

    this.service.removeMember(this.projectId(), memberId).subscribe({
      next: members => {
        this.service.refresh();
        if (leaving) {
          this.toast.success('Vous avez quitté le projet.');
          this.router.navigate(['/projects']);
          return;
        }
        this.project.update(project => (project ? { ...project, members, member_count: members.length } : project));
        this.toast.success(`${name} a été retiré(e) du projet.`);
      },
      error: error => this.toast.error(errorMessage(error, 'Impossible de retirer ce membre.'))
    });
  }

  protected onSaved(project: Project): void {
    this.editing.set(false);
    this.project.set(project);
  }

  protected async deleteProject(): Promise<void> {
    const project = this.project();
    if (!project) return;

    const confirmed = await this.confirm.ask({
      title: 'Supprimer ce projet ?',
      message: `« ${project.name} » et ses ${project.task_count} tâches seront définitivement supprimés. Cette action est irréversible.`,
      confirmLabel: 'Supprimer le projet',
      danger: true
    });
    if (!confirmed) return;

    this.service.deleteProject(project.id).subscribe({
      next: () => {
        this.toast.success('Projet supprimé.');
        this.service.refresh();
        this.router.navigate(['/projects']);
      },
      error: error => this.toast.error(errorMessage(error, 'Impossible de supprimer le projet.'))
    });
  }
}
