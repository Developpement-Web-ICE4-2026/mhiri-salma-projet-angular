import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

import { API_URL, ApiResponse } from '../config/api';
import { Project, ProjectMember, ProjectPayload } from '../../models/project.model';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly api = `${inject(API_URL)}/projects`;

  /** Cache partagé (barre latérale, filtres, formulaires). */
  private readonly _projects = signal<Project[]>([]);
  private readonly _loaded = signal(false);
  readonly projects = this._projects.asReadonly();
  readonly loaded = this._loaded.asReadonly();

  getProjects(): Observable<Project[]> {
    return this.http.get<ApiResponse<Project[]>>(this.api).pipe(
      map(res => res.data),
      tap(projects => {
        this._projects.set(projects);
        this._loaded.set(true);
      })
    );
  }

  refresh(): void {
    this.getProjects().subscribe({ error: () => undefined });
  }

  getProject(id: number): Observable<Project> {
    return this.http.get<ApiResponse<Project>>(`${this.api}/${id}`).pipe(map(res => res.data));
  }

  createProject(data: ProjectPayload): Observable<Project> {
    return this.http.post<ApiResponse<Project>>(this.api, data).pipe(map(res => res.data));
  }

  updateProject(id: number, data: ProjectPayload): Observable<Project> {
    return this.http.put<ApiResponse<Project>>(`${this.api}/${id}`, data).pipe(map(res => res.data));
  }

  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/${id}`);
  }

  addMember(projectId: number, email: string): Observable<ProjectMember[]> {
    return this.http
      .post<ApiResponse<ProjectMember[]>>(`${this.api}/${projectId}/members`, { email })
      .pipe(map(res => res.data));
  }

  removeMember(projectId: number, userId: number): Observable<ProjectMember[]> {
    return this.http
      .delete<ApiResponse<ProjectMember[]>>(`${this.api}/${projectId}/members/${userId}`)
      .pipe(map(res => res.data));
  }
}
