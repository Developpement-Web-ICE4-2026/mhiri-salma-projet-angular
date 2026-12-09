import { ChangeDetectionStrategy, Component } from '@angular/core';

interface BoardCard {
  title: string;
  priority: 'Basse' | 'Moyenne' | 'Haute' | 'Urgente';
  tone: 'low' | 'medium' | 'high' | 'urgent';
  due: string;
  late?: boolean;
  photo?: string;
}

interface BoardColumn {
  name: string;
  tone: 'todo' | 'progress' | 'review' | 'done';
  cards: BoardCard[];
}

const portrait = (id: string) => `https://randomuser.me/api/portraits/${id}.jpg`;

/**
 * Maquette du tableau Kanban affichée sur la landing.
 * Le contenu reprend le projet « Maison Atelier » des données de
 * démonstration (mêmes titres, priorités, statuts et personnes).
 */
@Component({
  selector: 'app-product-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="window">
      <div class="chrome">
        <span class="lights"><i></i><i></i><i></i></span>
        <span class="url">taskflow · Maison Atelier — Refonte du site</span>
      </div>
      <div class="app">
        <aside class="side">
          <span class="brand"><b></b>TaskFlow</span>
          @for (item of nav; track item.label) {
            <span class="nav" [class.on]="item.on"><i class="bi" [class]="item.icon"></i>{{ item.label }}</span>
          }
          <span class="group">Projets</span>
          @for (project of projects; track project.name) {
            <span class="nav"><i class="dot" [style.background]="project.color"></i>{{ project.name }}</span>
          }
        </aside>

        <div class="main">
          <div class="head">
            <div>
              <strong>Maison Atelier — Refonte du site</strong>
              <span class="progress"><span style="width: 33%"></span></span>
              <small>3 sur 9 tâches terminées</small>
            </div>
            <div class="faces">
              @for (photo of members; track photo) { <img [src]="photo" alt="" width="26" height="26" referrerpolicy="no-referrer" /> }
            </div>
          </div>

          <div class="columns">
            @for (column of columns; track column.name) {
              <div class="column">
                <span class="col-title"><i [class]="'s-' + column.tone"></i>{{ column.name }}</span>
                @for (card of column.cards; track card.title) {
                  <div class="card">
                    <span class="prio" [class]="'p-' + card.tone">{{ card.priority }}</span>
                    <b>{{ card.title }}</b>
                    <span class="meta">
                      <span [class.late]="card.late">{{ card.due }}</span>
                      @if (card.photo) { <img [src]="card.photo" alt="" width="20" height="20" referrerpolicy="no-referrer" /> }
                    </span>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './product-board.scss'
})
export class ProductBoard {
  protected readonly nav = [
    { label: 'Vue d’ensemble', icon: 'bi-grid-1x2' },
    { label: 'Tableau', icon: 'bi-kanban', on: true },
    { label: 'Mes tâches', icon: 'bi-person-check' },
    { label: 'Projets', icon: 'bi-folder2' }
  ];

  protected readonly projects = [
    { name: 'Maison Atelier', color: 'var(--project-slate)' },
    { name: 'Application mobile 2.0', color: 'var(--project-plum)' },
    { name: 'Campagne printemps', color: 'var(--project-sand)' }
  ];

  protected readonly members = ['men/32', 'women/44', 'women/68', 'men/46', 'women/65'].map(portrait);

  protected readonly columns: BoardColumn[] = [
    {
      name: 'À faire', tone: 'todo', cards: [
        { title: 'Développer la commande en une page', priority: 'Urgente', tone: 'urgent', due: '2 j de retard', late: true, photo: portrait('women/68') },
        { title: 'Recette multi-navigateurs Safari et Firefox', priority: 'Haute', tone: 'high', due: 'Dans 18 j', photo: portrait('men/46') }
      ]
    },
    {
      name: 'En cours', tone: 'progress', cards: [
        { title: 'Passe accessibilité sur la navigation', priority: 'Moyenne', tone: 'medium', due: 'Dans 5 j', photo: portrait('men/46') },
        { title: 'Rédiger l’article de lancement du journal', priority: 'Basse', tone: 'low', due: 'Dans 9 j', photo: portrait('women/65') }
      ]
    },
    {
      name: 'En revue', tone: 'review', cards: [
        { title: 'Intégrer la page catalogue', priority: 'Haute', tone: 'high', due: 'Dans 2 j', photo: portrait('women/68') }
      ]
    },
    {
      name: 'Terminé', tone: 'done', cards: [
        { title: 'Définir la direction artistique', priority: 'Haute', tone: 'high', due: 'Terminée', photo: portrait('women/44') },
        { title: 'Auditer le tunnel de commande actuel', priority: 'Moyenne', tone: 'medium', due: 'Terminée', photo: portrait('men/32') }
      ]
    }
  ];
}
