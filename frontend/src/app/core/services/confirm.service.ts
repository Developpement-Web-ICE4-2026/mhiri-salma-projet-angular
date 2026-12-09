import { Injectable, signal } from '@angular/core';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (value: boolean) => void;
}

/** Boîte de confirmation accessible (remplace window.confirm). */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request = signal<ConfirmRequest | null>(null);

  ask(options: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
    return new Promise(resolve => this.request.set({ ...options, resolve }));
  }

  close(result: boolean): void {
    this.request()?.resolve(result);
    this.request.set(null);
  }
}
