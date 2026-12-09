import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { Navbar } from '../../components/navbar/navbar';
import { Sidebar } from '../../components/sidebar/sidebar';
import { ProjectService } from '../../../core/services/project.service';
import { WorkspaceService } from '../../../core/services/workspace.service';
import { ConfirmHost } from '../../ui/confirm-host';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Navbar, Sidebar, ConfirmHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss'
})
export class MainLayout implements OnInit, OnDestroy {
  private readonly projects = inject(ProjectService);
  private readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  private poll?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.projects.refresh();
    this.workspace.refreshNotifications();

    // Les notifications sont rafraîchies toutes les 60 s
    this.poll = setInterval(() => this.workspace.refreshNotifications(), 60_000);

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.menuOpen.set(false));
  }

  ngOnDestroy(): void {
    clearInterval(this.poll);
  }
}
