import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'ui-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" role="status" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="toast.kind">
          <i class="bi" [class]="toast.kind === 'error' ? 'bi-exclamation-circle' : toast.kind === 'success' ? 'bi-check2-circle' : 'bi-info-circle'"></i>
          <span>{{ toast.message }}</span>
          <button type="button" class="icon-btn" (click)="toasts.dismiss(toast.id)" aria-label="Masquer">
            <i class="bi bi-x"></i>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 2000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 280px;
      max-width: 420px;
      padding: 8px 8px 8px 16px;
      border-radius: var(--radius);
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: #201d47;
      color: #f6f2ff;
      box-shadow: var(--shadow-lg);
      font-size: 13.5px;
      pointer-events: auto;
      animation: toast-in var(--base) var(--ease);
    }
    span { flex: 1; }
    .success i:first-child { color: #5fe0a6; }
    .error i:first-child { color: #ff8f94; }
    .info i:first-child { color: #c9a6ff; }
    .icon-btn { color: rgba(255, 255, 255, 0.6); width: 30px; height: 30px; }
    .icon-btn:hover { background: rgba(255, 255, 255, 0.08); color: var(--bg); }
    @keyframes toast-in { from { opacity: 0; transform: translateY(8px); } }
    @media (max-width: 600px) { .stack { left: 16px; right: 16px; bottom: 16px; } .toast { min-width: 0; } }
  `
})
export class Toasts {
  protected readonly toasts = inject(ToastService);
}
