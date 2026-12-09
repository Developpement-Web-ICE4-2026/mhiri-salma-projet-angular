import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { ProjectService } from '../../../core/services/project.service';
import { errorMessage } from '../../../core/services/toast.service';
import { Project } from '../../../models/project.model';
import { DueLabelPipe, dueState } from '../../../shared/pipes/dates';
import { Avatar } from '../../../shared/ui/avatar';
import { EmptyState } from '../../../shared/ui/empty-state';
import { ProjectForm } from '../project-form/project-form';

@Component({
  selector: 'app-project-list',
  imports: [RouterLink, FormsModule, Avatar, EmptyState, ProjectForm, DueLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-list.html',
  styleUrl: './project-list.scss'
})
export class ProjectList implements OnInit {
  private readonly service = inject(ProjectService);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly scope = signal<'all' | 'owner' | 'member'>('all');
  protected readonly formOpen = signal(false);
  protected readonly dueState = dueState;

  protected readonly projects = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.service.projects().filter(project =>
      (this.scope() === 'all' || project.my_role === this.scope()) &&
      (!term || project.name.toLowerCase().includes(term) || project.description?.toLowerCase().includes(term))
    );
  });

  protected readonly total = computed(() => this.service.projects().length);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.getProjects().subscribe({
      next: () => this.loading.set(false),
      error: error => {
        this.error.set(errorMessage(error, 'Les projets n’ont pas pu être chargés.'));
        this.loading.set(false);
      }
    });
  }

  protected onCreated(project: Project): void {
    this.formOpen.set(false);
    this.router.navigate(['/projects', project.id]);
  }
}
