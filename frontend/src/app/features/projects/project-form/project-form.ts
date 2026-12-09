import {
  ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ProjectService } from '../../../core/services/project.service';
import { ToastService, errorMessage } from '../../../core/services/toast.service';
import { PROJECT_COLORS, Project, ProjectColor } from '../../../models/project.model';
import { COLOR_LABELS } from '../../../shared/pipes/labels';
import { Dialog } from '../../../shared/ui/dialog';

/** Fenêtre de création / modification d'un projet. */
@Component({
  selector: 'app-project-form',
  imports: [ReactiveFormsModule, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog [open]="open()" [heading]="project() ? 'Modifier le projet' : 'Nouveau projet'"
               (closed)="closed.emit()">
      <form id="project-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label class="label" for="project-name">Nom</label>
          <input id="project-name" class="input" formControlName="name" placeholder="ex. Refonte du site web"
                 [class.is-invalid]="nameInvalid" [attr.aria-invalid]="nameInvalid" aria-describedby="project-name-error" />
          @if (nameInvalid) { <span class="field-error" id="project-name-error">Le nom du projet est obligatoire.</span> }
        </div>

        <div class="field">
          <label class="label" for="project-description">Description</label>
          <textarea id="project-description" class="textarea" formControlName="description"
                    placeholder="De quoi parle ce projet ?"></textarea>
        </div>

        <div class="field-row">
          <fieldset class="field">
            <legend class="label">Couleur</legend>
            <div class="swatches">
              @for (color of colors; track color) {
                <label class="swatch" [style.--project]="'var(--project-' + color + ')'">
                  <input type="radio" formControlName="color" [value]="color" />
                  <span [attr.aria-label]="colorLabels[color]"></span>
                </label>
              }
            </div>
          </fieldset>
          <div class="field">
            <label class="label" for="project-due">Date cible</label>
            <input id="project-due" type="date" class="input" formControlName="due_date" />
          </div>
        </div>
      </form>

      <ng-container dialog-footer>
        <button type="button" class="btn btn-ghost" (click)="closed.emit()">Annuler</button>
        <button type="submit" form="project-form" class="btn btn-primary" [disabled]="saving()">
          @if (saving()) { <span class="spinner" aria-hidden="true"></span> }
          {{ project() ? 'Enregistrer' : 'Créer le projet' }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
  styles: `
    fieldset { border: 0; padding: 0; margin: 0 0 20px; }
    legend { margin-bottom: 8px; }
    .swatches { display: flex; gap: 10px; padding-top: 4px; }
    .swatch { position: relative; cursor: pointer; }
    .swatch input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
    .swatch span {
      display: block; width: 28px; height: 28px; border-radius: 8px;
      background: var(--project); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
      transition: box-shadow var(--fast) var(--ease);
    }
    .swatch input:checked + span { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--ink); }
    .swatch input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 4px; }
  `
})
export class ProjectForm {
  private readonly service = inject(ProjectService);
  private readonly toast = inject(ToastService);

  readonly open = input(false);
  readonly project = input<Project | null>(null);
  readonly saved = output<Project>();
  readonly closed = output<void>();

  protected readonly colors = PROJECT_COLORS;
  protected readonly colorLabels = COLOR_LABELS;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    color: ['sage' as ProjectColor],
    due_date: ['']
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const project = this.project();

      untracked(() => {
        this.submitted.set(false);
        this.form.reset({
          name: project?.name ?? '',
          description: project?.description ?? '',
          color: project?.color ?? 'sage',
          due_date: project?.due_date ?? ''
        });
      });
    });
  }

  protected get nameInvalid(): boolean {
    const control = this.form.controls.name;
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid || this.saving()) return;

    const value = this.form.getRawValue();
    const payload = {
      name: value.name.trim(),
      description: value.description.trim() || null,
      color: value.color,
      due_date: value.due_date || null
    };
    const current = this.project();

    this.saving.set(true);
    (current ? this.service.updateProject(current.id, payload) : this.service.createProject(payload)).subscribe({
      next: project => {
        this.saving.set(false);
        this.toast.success(current ? 'Projet mis à jour.' : 'Projet créé.');
        this.service.refresh();
        this.saved.emit(project);
      },
      error: error => {
        this.saving.set(false);
        this.toast.error(errorMessage(error, 'Impossible d’enregistrer le projet.'));
      }
    });
  }
}
