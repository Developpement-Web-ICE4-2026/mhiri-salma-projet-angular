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

  private readonly _notifications = signal<AppNotification[]>([]);
  private readonly _unreadCount = signal(0);
  readonly notifications = this._notifications.asReadonly();
  readonly unreadCount = this._unreadCount.asReadonly();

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
          this._notifications.set(res.data);
          this._unreadCount.set(res.unread);
        },
        error: () => undefined
      });
  }

  markRead(notification: AppNotification): void {
    if (notification.is_read) {
      return;
    }

    this._notifications.update(list =>
      list.map(item => (item.id === notification.id ? { ...item, is_read: true } : item))
    );
    this._unreadCount.update(count => Math.max(0, count - 1));
    this.http.patch(`${this.api}/notifications/${notification.id}/read`, {}).subscribe();
  }

  markAllRead(): Observable<unknown> {
    return this.http.patch(`${this.api}/notifications/read-all`, {}).pipe(
      tap(() => {
        this._notifications.update(list => list.map(item => ({ ...item, is_read: true })));
        this._unreadCount.set(0);
      })
    );
  }
}
