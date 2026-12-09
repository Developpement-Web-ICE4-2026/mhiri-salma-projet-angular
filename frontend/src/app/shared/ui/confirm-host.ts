import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../../core/services/confirm.service';
import { Dialog } from './dialog';

@Component({
  selector: 'ui-confirm-host',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog [open]="!!confirm.request()" [heading]="confirm.request()?.title ?? ''"
               (closed)="confirm.close(false)">
      <p class="message">{{ confirm.request()?.message }}</p>
      <ng-container dialog-footer>
        <button type="button" class="btn btn-ghost" (click)="confirm.close(false)">Annuler</button>
        <button type="button" class="btn" [class.btn-danger]="confirm.request()?.danger"
                [class.btn-primary]="!confirm.request()?.danger" (click)="confirm.close(true)">
          {{ confirm.request()?.confirmLabel ?? 'Confirmer' }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
  styles: `.message { color: var(--text-2); padding-bottom: 12px; }`
})
export class ConfirmHost {
  protected readonly confirm = inject(ConfirmService);
}
