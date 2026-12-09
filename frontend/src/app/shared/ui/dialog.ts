import {
  ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild
} from '@angular/core';

/**
 * Fenêtre modale basée sur <dialog> : piège du focus, touche Échap et
 * restitution du focus fournis nativement par le navigateur.
 * variant="drawer" l'ancre à droite (panneau de détail).
 */
@Component({
  selector: 'ui-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog [class]="variant()" [attr.aria-labelledby]="titleId"
            (cancel)="$event.preventDefault(); closed.emit()"
            (click)="onBackdrop($event)">
      <div class="panel">
        <header>
          <div>
            <h2 [id]="titleId">{{ heading() }}</h2>
            @if (meta()) { <p class="meta">{{ meta() }}</p> }
          </div>
          <button type="button" class="icon-btn" (click)="closed.emit()" aria-label="Fermer">
            <i class="bi bi-x-lg"></i>
          </button>
        </header>
        <div class="body"><ng-content /></div>
        <footer><ng-content select="[dialog-footer]" /></footer>
      </div>
    </dialog>
  `,
  styleUrl: './dialog.scss'
})
export class Dialog {
  private static counter = 0;

  readonly open = input(false);
  readonly heading = input.required<string>();
  /** Contexte factuel affiché sous le titre (ex. le projet de la tâche). */
  readonly meta = input('');
  readonly variant = input<'modal' | 'drawer'>('modal');
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${++Dialog.counter}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;

      if (this.open() && !element.open) {
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.closed.emit();
    }
  }
}
