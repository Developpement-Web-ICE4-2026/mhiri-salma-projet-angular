import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'taskflow.theme';
const THEME_COLORS: Record<Theme, string> = { light: '#f6f2ff', dark: '#0e0c24' };

/**
 * Thème clair / sombre.
 * Le choix est mémorisé dans le localStorage ; sans choix, on suit la
 * préférence du système. Le thème est appliqué via l'attribut
 * `data-theme` de <html>, que les tokens CSS de styles.scss écoutent.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly _theme = signal<Theme>(this.initialTheme());
  readonly theme = this._theme.asReadonly();

  constructor() {
    effect(() => {
      const theme = this._theme();
      const root = this.document.documentElement;
      root.setAttribute('data-theme', theme);
      this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
      if (this.isBrowser) {
        localStorage.setItem(STORAGE_KEY, theme);
      }
    });
  }

  toggle(): void {
    this._theme.update(theme => (theme === 'dark' ? 'light' : 'dark'));
  }

  private initialTheme(): Theme {
    if (!this.isBrowser) {
      return 'light';
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    // matchMedia peut manquer (environnement de test, très vieux navigateurs)
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
}
