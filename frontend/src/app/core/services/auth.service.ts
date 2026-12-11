import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_URL } from '../config/api';
import { AuthResponse, LoginDTO, RegisterDTO, User } from '../../models/user.model';

const TOKEN_KEY = 'taskflow.token';
const USER_KEY = 'taskflow.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = `${inject(API_URL)}/auth`;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly token = signal<string | null>(this.read(TOKEN_KEY));
  private readonly _currentUser = signal<User | null>(this.readUser());
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => !!this.token() && !this.isExpired(this.token()!));

  register(data: RegisterDTO): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.api}/register`, data)
      .pipe(tap(response => this.saveSession(response)));
  }

  login(data: LoginDTO): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.api}/login`, data)
      .pipe(tap(response => this.saveSession(response)));
  }

  logout(redirect = true): void {
    if (this.isBrowser) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }

    this.token.set(null);
    this._currentUser.set(null);

    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  /** Met à jour l'utilisateur en session après une modification de profil. */
  updateUser(user: User): void {
    if (this.isBrowser) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }

    this._currentUser.set(user);
  }

  getToken(): string | null {
    return this.token();
  }

  private saveSession(response: AuthResponse): void {
    if (this.isBrowser) {
      localStorage.setItem(TOKEN_KEY, response.token);
      localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    }

    this.token.set(response.token);
    this._currentUser.set(response.user);
  }

  /** Un JWT expiré est traité comme une absence de session. */
  private isExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  }

  private read(key: string): string | null {
    return this.isBrowser ? localStorage.getItem(key) : null;
  }

  private readUser(): User | null {
    const stored = this.read(USER_KEY);

    if (!stored) {
      return null;
    }

    try {
      return JSON.parse(stored) as User;
    } catch {
      return null;
    }
  }
}
