import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ui-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>{{ heading() }}</h3>
    @if (text()) { <p>{{ text() }}</p> }
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 48px 24px;
    }
    h3 { font-family: var(--font-display); font-size: 17px; font-weight: 600; letter-spacing: -0.015em; }
    p { max-width: 44ch; margin-top: 6px; color: var(--muted); }
    .actions:not(:empty) { margin-top: 24px; display: flex; gap: 12px; }
  `
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly text = input<string>('');
}
