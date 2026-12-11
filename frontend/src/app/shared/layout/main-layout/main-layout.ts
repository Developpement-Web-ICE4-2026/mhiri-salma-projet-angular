import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, interval } from 'rxjs';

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
export class MainLayout {
  private readonly projects = inject(ProjectService);
  private readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);

  constructor() {
    this.projects.refresh();
    this.workspace.refreshNotifications();

    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      // Les notifications sont rafraîchies toutes les 60 s côté navigateur
      interval(60_000)
        .pipe(takeUntilDestroyed())
        .subscribe(() => this.workspace.refreshNotifications());
    }

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => this.menuOpen.set(false));
  }
}
