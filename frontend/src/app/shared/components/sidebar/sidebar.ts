import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { ProjectService } from '../../../core/services/project.service';
import { Avatar } from '../../ui/avatar';
import { Logo } from '../../ui/logo';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Avatar, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class Sidebar {
  protected readonly auth = inject(AuthService);
  protected readonly projectService = inject(ProjectService);

  /** Émis après une navigation (ferme le tiroir sur mobile). */
  readonly navigate = output<void>();

  protected readonly links = [
    { path: '/dashboard', label: 'Vue d’ensemble', icon: 'bi-grid-1x2', query: null },
    { path: '/tasks', label: 'Tableau', icon: 'bi-kanban', query: null },
    { path: '/tasks', label: 'Mes tâches', icon: 'bi-person-check', query: { assignee: 'me' } },
    { path: '/projects', label: 'Projets', icon: 'bi-folder2', query: null }
  ];
}
