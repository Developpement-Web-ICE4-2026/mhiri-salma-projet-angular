import { InjectionToken } from '@angular/core';

/** URL de base de l'API REST (surchargeable dans app.config.ts). */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:5000/api'
});

/** Enveloppe standard des réponses de l'API TaskFlow. */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}
