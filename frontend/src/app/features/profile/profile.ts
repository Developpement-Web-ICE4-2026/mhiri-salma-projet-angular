import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators
} from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService, errorMessage } from '../../core/services/toast.service';
import { ProfileStats, User } from '../../models/user.model';
import { LongDatePipe } from '../../shared/pipes/dates';
import { Avatar } from '../../shared/ui/avatar';
import { ACCEPTED_IMAGE_TYPES, toSquareJpeg } from '../../shared/utils/image';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null =>
  group.get('newPassword')?.value === group.get('confirmPassword')?.value ? null : { mismatch: true };

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, Avatar, LongDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.html',
  styleUrl: './profile.scss'
})
export class Profile {
  private readonly fb = inject(FormBuilder);
  private readonly profile = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly accept = ACCEPTED_IMAGE_TYPES.join(',');
  protected readonly user = this.auth.currentUser;
  protected readonly stats = signal<ProfileStats | null>(null);
  protected readonly loadError = signal(false);

  protected readonly uploading = signal(false);
  protected readonly dragging = signal(false);
  protected readonly savingInfo = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly passwordError = signal<string | null>(null);
  protected readonly hasPhoto = computed(() => !!this.user()?.avatar_url);

  protected readonly completion = computed(() => {
    const stats = this.stats();
    return stats && stats.assigned ? Math.round((stats.completed / stats.assigned) * 100) : 0;
  });

  protected readonly info = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    job_title: ['', Validators.maxLength(100)],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]]
  });

  protected readonly password = this.fb.nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required]
    },
    { validators: passwordsMatch }
  );

  constructor() {
    const current = this.user();
    if (current) this.fillInfo(current);

    this.profile
      .getProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ user, stats }) => {
          this.stats.set(stats);
          if (!this.info.dirty) this.fillInfo(user);
        },
        error: () => this.loadError.set(true)
      });
  }

  // ---- Photo de profil ----------------------------------------------------

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.upload(file);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.upload(file);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  private async upload(file: File): Promise<void> {
    if (this.uploading()) return;
    this.uploading.set(true);

    let image: string;
    try {
      image = await toSquareJpeg(file);
    } catch (error) {
      this.uploading.set(false);
      this.toast.error((error as Error).message);
      return;
    }

    this.profile
      .uploadAvatar(image)
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: () => this.toast.success('Photo de profil mise à jour.'),
        error: error => this.toast.error(errorMessage(error, 'Impossible d’enregistrer la photo.'))
      });
  }

  protected async removePhoto(): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Retirer la photo ?',
      message: 'Vos initiales s’afficheront à la place de votre photo.',
      confirmLabel: 'Retirer'
    });
    if (!ok) return;

    this.uploading.set(true);
    this.profile
      .removeAvatar()
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: () => this.toast.success('Photo de profil retirée.'),
        error: error => this.toast.error(errorMessage(error))
      });
  }

  // ---- Informations -------------------------------------------------------

  protected saveInfo(): void {
    if (this.info.invalid) {
      this.info.markAllAsTouched();
      return;
    }

    const { name, job_title, email } = this.info.getRawValue();
    this.savingInfo.set(true);

    this.profile
      .update({ name: name.trim(), job_title: job_title.trim() || null, email: email.trim() })
      .pipe(finalize(() => this.savingInfo.set(false)))
      .subscribe({
        next: user => {
          this.fillInfo(user);
          this.toast.success('Profil mis à jour.');
        },
        error: error => this.toast.error(errorMessage(error, 'Impossible de mettre à jour le profil.'))
      });
  }

  protected resetInfo(): void {
    const current = this.user();
    if (current) this.fillInfo(current);
  }

  // ---- Sécurité -----------------------------------------------------------

  protected savePassword(): void {
    this.passwordError.set(null);

    if (this.password.invalid) {
      this.password.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.password.getRawValue();
    this.savingPassword.set(true);

    this.profile
      .changePassword(currentPassword, newPassword)
      .pipe(finalize(() => this.savingPassword.set(false)))
      .subscribe({
        next: () => {
          this.password.reset();
          this.toast.success('Mot de passe modifié.');
        },
        error: error => this.passwordError.set(errorMessage(error, 'Impossible de modifier le mot de passe.'))
      });
  }

  protected invalid(group: 'info' | 'password', name: string): boolean {
    const form: AbstractControl = group === 'info' ? this.info : this.password;
    const control = form.get(name);
    if (!control) return false;
    if (name === 'confirmPassword' && this.password.hasError('mismatch') && control.touched) return true;
    return control.invalid && control.touched;
  }

  private fillInfo(user: User): void {
    this.info.reset({ name: user.name, job_title: user.job_title ?? '', email: user.email });
  }
}
