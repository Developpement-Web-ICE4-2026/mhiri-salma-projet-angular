import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeToggle } from '../../../shared/ui/theme-toggle';
import { Logo } from '../../../shared/ui/logo';

/** Mise en page commune connexion / inscription : vitrine produit + formulaire. */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink, Logo, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss'
})
export class AuthShell {
  readonly heading = input.required<string>();
  readonly subheading = input('');

  protected readonly year = new Date().getFullYear();
  /** Portraits de l'équipe de démonstration (mêmes photos que la seed). */
  protected readonly faces = ['men/32', 'women/44', 'men/75', 'women/68', 'men/46'];
}
