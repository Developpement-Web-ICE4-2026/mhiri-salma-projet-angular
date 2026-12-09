import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { API_URL, ApiResponse } from '../config/api';
import { Task, TaskFilters, TaskPayload, TaskStatus } from '../../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly api = `${inject(API_URL)}/tasks`;

  getTasks(filters: TaskFilters = {}): Observable<Task[]> {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<ApiResponse<Task[]>>(this.api, { params }).pipe(map(res => res.data));
  }

  getTask(id: number): Observable<Task> {
    return this.http.get<ApiResponse<Task>>(`${this.api}/${id}`).pipe(map(res => res.data));
  }

  createTask(data: TaskPayload): Observable<Task> {
    return this.http.post<ApiResponse<Task>>(this.api, data).pipe(map(res => res.data));
  }

  updateTask(id: number, data: Partial<TaskPayload>): Observable<Task> {
    return this.http.put<ApiResponse<Task>>(`${this.api}/${id}`, data).pipe(map(res => res.data));
  }

  /** Persiste un glisser-déposer : nouveau statut + ordre de la colonne cible. */
  moveTask(id: number, status: TaskStatus, orderedIds: number[]): Observable<Task> {
    return this.http
      .patch<ApiResponse<Task>>(`${this.api}/${id}/move`, { status, ordered_ids: orderedIds })
      .pipe(map(res => res.data));
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/${id}`);
  }
}
