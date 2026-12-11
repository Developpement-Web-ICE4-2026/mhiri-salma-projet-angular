import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();
  private nextId = 1;

  success(message: string): void {
    this.push('success', message);
  }

  error(message: string): void {
    this.push('error', message);
  }

  info(message: string): void {
    this.push('info', message);
  }

  dismiss(id: number): void {
    this._toasts.update(list => list.filter(toast => toast.id !== id));
  }

  private push(kind: Toast['kind'], message: string): void {
    const id = this.nextId++;
    this._toasts.update(list => [...list.slice(-2), { id, kind, message }]);
    setTimeout(() => this.dismiss(id), kind === 'error' ? 6000 : 3500);
  }
}

/** Message lisible à partir d'une erreur HTTP de l'API. */
export const errorMessage = (error: unknown, fallback = 'Une erreur est survenue. Veuillez réessayer.'): string => {
  const httpError = error as { status?: number; error?: { message?: string } };

  if (httpError?.status === 0) {
    return 'Le serveur est injoignable. Vérifiez que l’API est démarrée.';
  }

  return httpError?.error?.message || fallback;
};
