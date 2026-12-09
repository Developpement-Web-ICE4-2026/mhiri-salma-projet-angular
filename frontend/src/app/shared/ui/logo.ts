import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * Identité TaskFlow : un monogramme « T » dont la hampe s'infléchit en
 * courbe (le flux), en blanc sur une tuile au dégradé indigo → violet,
 * avec un mot-symbole violet.
 */
@Component({
  selector: 'ui-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="mark" viewBox="0 0 40 40" [style.width.px]="size()" [style.height.px]="size()" aria-hidden="true">
      <defs>
        <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#6d6fff" />
          <stop offset="0.55" stop-color="#9747ff" />
          <stop offset="1" stop-color="#c86bff" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" class="tile" [attr.fill]="'url(#' + gradientId + ')'" />
      <path d="M11.5 13.25h17" class="stroke" />
      <path d="M20 13.25v8.5c0 4.6 2.9 7.2 7.6 6.6" class="stroke" />
      <circle cx="13.4" cy="27.2" r="2.3" class="dot" />
    </svg>
    @if (wordmark()) {
      <span class="word" [style.font-size.px]="size() * 0.56">TaskFlow</span>
    }
  `,
  host: {
    class: 'ui-logo',
    '[class.light]': "tone() === 'light'"
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.55em;
      color: var(--ink);
      line-height: 1;
    }
    .mark {
      flex-shrink: 0;
    }
    .stroke {
      fill: none;
      stroke: #fff;
      stroke-width: 2.8;
      stroke-linecap: round;
    }
    .dot {
      fill: #fff;
      opacity: 0.85;
    }
    .word {
      color: var(--accent-bright);
      font-family: var(--font-display);
      font-weight: 700;
      letter-spacing: -0.03em;
    }
    :host(.light) .word {
      color: #fff;
    }
  `
})
export class Logo {
  /** Hauteur du monogramme en pixels. */
  readonly size = input(34);
  readonly wordmark = input(true);
  readonly tone = input<'dark' | 'light'>('dark');

  protected readonly gradientId = `tf-logo-${nextId++}`;
}
