import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { API_URL } from '../../core/config/api';

/** Avatar : image si disponible, sinon monogramme. */
@Component({
  selector: 'ui-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (image(); as url) {
      <img [src]="url" [alt]="decorative() ? '' : name()" [width]="size()" [height]="size()"
           loading="lazy" decoding="async" referrerpolicy="no-referrer" (error)="failedUrl.set(url)" />
    } @else {
      <span [attr.aria-hidden]="decorative() ? 'true' : null"
            [attr.aria-label]="decorative() ? null : name()">{{ initials() }}</span>
    }
  `,
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.38',
    '[attr.title]': 'name()'
  },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      flex-shrink: 0;
      overflow: hidden;
      border-radius: 50%;
      background: var(--accent-soft);
      color: var(--accent-deep);
      font-weight: 600;
      letter-spacing: 0.02em;
      box-shadow: 0 0 0 2px var(--avatar-ring, var(--surface));
    }
    img { width: 100%; height: 100%; object-fit: cover; }
    span { line-height: 1; }
  `
})
export class Avatar {
  readonly name = input.required<string>();
  readonly src = input<string | null | undefined>(null);
  readonly size = input(32);
  readonly decorative = input(false);

  /** Les photos envoyées sont servies par l'API (/uploads/…). */
  private readonly apiOrigin = inject(API_URL).replace(/\/api\/?$/, '');

  private readonly url = computed(() => {
    const src = this.src();
    if (!src) return null;
    return src.startsWith('/uploads/') ? this.apiOrigin + src : src;
  });

  /** Mémorise l'URL en échec : une nouvelle photo réessaie automatiquement. */
  protected readonly failedUrl = signal<string | null>(null);

  protected readonly image = computed(() => {
    const url = this.url();
    return url && url !== this.failedUrl() ? url : null;
  });
  protected readonly initials = computed(() =>
    this.name()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]!.toUpperCase())
      .join('')
  );
}
