import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { API_URL, ApiResponse } from '../config/api';
import { Activity, AppNotification, DashboardStats } from '../../models/activity.model';
import { User } from '../../models/user.model';

/** Tableau de bord, activité, notifications et annuaire. */
@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = signal(0);

  getDashboard(): Observable<DashboardStats> {
    return this.http
      .get<ApiResponse<DashboardStats>>(`${this.api}/dashboard`)
      .pipe(map(res => res.data));
  }

  getActivities(projectId?: number, limit = 20): Observable<Activity[]> {
    let params = new HttpParams().set('limit', limit);

    if (projectId) {
      params = params.set('project_id', projectId);
    }

    return this.http
      .get<ApiResponse<Activity[]>>(`${this.api}/activities`, { params })
      .pipe(map(res => res.data));
  }

  searchUsers(search: string): Observable<User[]> {
    return this.http
      .get<ApiResponse<User[]>>(`${this.api}/users`, { params: { search } })
      .pipe(map(res => res.data));
  }

  refreshNotifications(): void {
    this.http
      .get<ApiResponse<AppNotification[]> & { unread: number }>(`${this.api}/notifications`)
      .subscribe({
        next: res => {
          this.notifications.set(res.data);
          this.unreadCount.set(res.unread);
        },
        error: () => undefined
      });
  }

  markRead(notification: AppNotification): void {
    if (notification.is_read) {
      return;
    }

    this.notifications.update(list =>
      list.map(item => (item.id === notification.id ? { ...item, is_read: true } : item))
    );
    this.unreadCount.update(count => Math.max(0, count - 1));
    this.http.patch(`${this.api}/notifications/${notification.id}/read`, {}).subscribe();
  }

  markAllRead(): Observable<unknown> {
    return this.http.patch(`${this.api}/notifications/read-all`, {}).pipe(
      tap(() => {
        this.notifications.update(list => list.map(item => ({ ...item, is_read: true })));
        this.unreadCount.set(0);
      })
    );
  }
}
