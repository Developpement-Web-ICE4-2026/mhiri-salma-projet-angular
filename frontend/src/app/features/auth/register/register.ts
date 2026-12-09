import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { ToastService, errorMessage } from '../../../core/services/toast.service';
import { AuthShell } from '../shared/auth-shell';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null =>
  group.get('password')?.value === group.get('confirmPassword')?.value ? null : { mismatch: true };

type Field = 'name' | 'email' | 'password' | 'confirmPassword';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      name: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required]
    },
    { validators: passwordsMatch }
  );

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly submitted = signal(false);

  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  /** Indicateur de robustesse : longueur, casse mixte, chiffre, symbole. */
  protected readonly strength = computed(() => {
    const value = this.password();
    if (!value) return 0;

    return [
      value.length >= 8,
      /[a-z]/.test(value) && /[A-Z]/.test(value),
      /\d/.test(value),
      /[^A-Za-z0-9]/.test(value)
    ].filter(Boolean).length;
  });

  protected readonly strengthLabel = computed(
    () => ['', 'faible', 'moyenne', 'bonne', 'excellente'][this.strength()]
  );

  protected invalid(name: Field): boolean {
    const control = this.form.controls[name];
    const mismatch = name === 'confirmPassword' && this.form.hasError('mismatch');
    return (control.invalid || mismatch) && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set('');

    if (this.form.invalid) {
      return;
    }

    const { name, email, password } = this.form.getRawValue();
    this.loading.set(true);

    this.auth.register({ name, email, password }).subscribe({
      next: user => {
        this.toast.success(`Bienvenue sur TaskFlow, ${user.user.name.split(' ')[0]}.`);
        this.router.navigate(['/dashboard']);
      },
      error: error => {
        this.loading.set(false);
        this.error.set(errorMessage(error, 'Impossible de créer votre compte.'));
      }
    });
  }
}
