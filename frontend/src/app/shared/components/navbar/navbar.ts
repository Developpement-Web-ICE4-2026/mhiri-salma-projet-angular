import {
  ChangeDetectionStrategy, Component, ElementRef, inject, output, signal
} from '@angular/core';
import { ThemeToggle } from '../../ui/theme-toggle';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { WorkspaceService } from '../../../core/services/workspace.service';
import { AppNotification } from '../../../models/activity.model';
import { TimeAgoPipe } from '../../pipes/dates';
import { Avatar } from '../../ui/avatar';

/** Barre supérieure : recherche globale, notifications, compte. */
@Component({
  selector: 'app-navbar',
  imports: [FormsModule, RouterLink, Avatar, TimeAgoPipe, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown)': 'onKeydown($event)'
  }
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly menu = output<void>();

  protected readonly search = signal('');
  protected readonly panelOpen = signal(false);

  protected submitSearch(): void {
    const search = this.search().trim();
    this.router.navigate(['/tasks'], { queryParams: search ? { search } : {} });
  }

  protected togglePanel(): void {
    this.panelOpen.update(open => !open);

    if (this.panelOpen()) {
      this.workspace.refreshNotifications();
    }
  }

  protected openNotification(notification: AppNotification): void {
    this.workspace.markRead(notification);
    this.panelOpen.set(false);

    if (notification.project_id) {
      this.router.navigate(['/projects', notification.project_id]);
    }
  }

  protected markAll(): void {
    this.workspace.markAllRead().subscribe();
  }

  protected onDocumentClick(event: MouseEvent): void {
    const panel = this.host.nativeElement.querySelector('.notifications');

    if (this.panelOpen() && panel && !panel.contains(event.target as Node)) {
      this.panelOpen.set(false);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.panelOpen.set(false);
    }

    // Raccourci "/" : focus sur la recherche
    const target = event.target as HTMLElement;
    if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      event.preventDefault();
      this.host.nativeElement.querySelector<HTMLInputElement>('#global-search')?.focus();
    }
  }
}
