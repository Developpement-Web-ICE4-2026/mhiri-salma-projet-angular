import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';

/** Bouton de bascule entre le thème clair et le thème sombre. */
@Component({
  selector: 'ui-theme-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="icon-btn toggle" (click)="theme.toggle()"
            [attr.aria-label]="label()" [attr.title]="label()" [attr.aria-pressed]="dark()">
      <i class="bi" [class.bi-moon-stars]="!dark()" [class.bi-sun]="dark()" aria-hidden="true"></i>
    </button>
  `,
  styles: `
    .toggle i {
      display: inline-block;
      transition: transform 400ms var(--ease);
    }
    .toggle:hover i {
      transform: rotate(-18deg);
    }
  `
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly dark = computed(() => this.theme.theme() === 'dark');
  protected readonly label = computed(() => (this.dark() ? 'Passer en mode clair' : 'Passer en mode sombre'));
}
