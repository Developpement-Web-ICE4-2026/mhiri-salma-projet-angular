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
  private readonly _request = signal<ConfirmRequest | null>(null);
  readonly request = this._request.asReadonly();

  ask(options: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
    return new Promise(resolve => this._request.set({ ...options, resolve }));
  }

  close(result: boolean): void {
    this._request()?.resolve(result);
    this._request.set(null);
  }
}
