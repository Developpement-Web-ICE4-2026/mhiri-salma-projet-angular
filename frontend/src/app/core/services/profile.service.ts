import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { API_URL, ApiResponse } from '../config/api';
import { AuthService } from './auth.service';
import { ProfileOverview, ProfileUpdate, User } from '../../models/user.model';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = `${inject(API_URL)}/profile`;

  getProfile(): Observable<ProfileOverview> {
    return this.http.get<ApiResponse<ProfileOverview>>(this.api).pipe(
      map(response => response.data),
      tap(({ user }) => this.auth.updateUser(user))
    );
  }

  update(changes: ProfileUpdate): Observable<User> {
    return this.http.patch<ApiResponse<User>>(this.api, changes).pipe(this.syncUser());
  }

  /** `image` : data URL JPEG/PNG/WebP déjà recadrée côté client. */
  uploadAvatar(image: string): Observable<User> {
    return this.http.put<ApiResponse<User>>(`${this.api}/avatar`, { image }).pipe(this.syncUser());
  }

  removeAvatar(): Observable<User> {
    return this.http.delete<ApiResponse<User>>(`${this.api}/avatar`).pipe(this.syncUser());
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http
      .put<ApiResponse<unknown>>(`${this.api}/password`, {
        current_password: currentPassword,
        new_password: newPassword
      })
      .pipe(map(() => undefined));
  }

  private syncUser() {
    return (source: Observable<ApiResponse<User>>) =>
      source.pipe(
        map(response => response.data),
        tap(user => this.auth.updateUser(user))
      );
  }
}
