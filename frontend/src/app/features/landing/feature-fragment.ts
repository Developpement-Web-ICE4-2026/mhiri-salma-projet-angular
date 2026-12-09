import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type FeatureKind = 'board' | 'filters' | 'priority' | 'team' | 'chart' | 'activity';

export interface TeamMember {
  name: string;
  job: string;
  photo: string;
}

/**
 * Fragment de la vraie interface illustrant une fonctionnalité de la landing :
 * mêmes badges, filtres et avatars que dans l'application.
 */
@Component({
  selector: 'app-feature-fragment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (kind()) {
      @case ('board') {
        <div class="frag-board">
          <span class="frag-col"><b>En revue</b><span class="frag-card ghost"></span></span>
          <span class="frag-col"><b>Terminé</b><span class="frag-card lifted">Intégrer la page catalogue</span></span>
        </div>
      }
      @case ('filters') {
        <div class="frag-chips">
          <span class="chip on">Priorité : haute</span>
          <span class="chip on">Assignées à moi</span>
          <span class="chip">En retard</span>
          <span class="chip">Sous 7 jours</span>
        </div>
      }
      @case ('priority') {
        <div class="frag-list">
          <span><span class="badge priority-urgent">Urgente</span><em class="late">2 j de retard</em></span>
          <span><span class="badge priority-high">Haute</span><em>Dans 2 j</em></span>
          <span><span class="badge priority-medium">Moyenne</span><em>Dans 5 j</em></span>
        </div>
      }
      @case ('team') {
        <div class="frag-team">
          @for (member of team().slice(0, 5); track member.name) {
            <img [src]="member.photo" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer" />
          }
          <span class="more">+{{ team().length - 5 }}</span>
        </div>
      }
      @case ('chart') {
        <div class="frag-chart">
          @for (bar of bars; track $index) { <span [style.height.%]="bar * 13"></span> }
        </div>
      }
      @case ('activity') {
        <div class="frag-activity">
          <img [src]="team()[1].photo" alt="" width="28" height="28" loading="lazy" referrerpolicy="no-referrer" />
          <span><b>Inès Laurent</b> a terminé « Définir la direction artistique »</span>
        </div>
      }
    }
  `,
  styleUrl: './feature-fragment.scss'
})
export class FeatureFragment {
  readonly kind = input.required<FeatureKind>();
  readonly team = input.required<TeamMember[]>();

  /** Silhouette d'histogramme décorative (aucune donnée affichée). */
  protected readonly bars = [3, 5, 2, 6, 4, 7, 5];
}
