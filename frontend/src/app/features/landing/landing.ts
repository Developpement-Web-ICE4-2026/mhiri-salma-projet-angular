import {
  ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, signal, viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { Reveal } from '../../shared/directives/reveal';
import { FeatureFragment, FeatureKind } from './feature-fragment';
import { ThemeToggle } from '../../shared/ui/theme-toggle';
import { HeroScene } from './hero-scene';
import { ProductBoard } from './product-board';
import { Logo } from '../../shared/ui/logo';

interface Figure {
  value: number;
  suffix: string;
  label: string;
}

@Component({
  selector: 'app-landing',
  imports: [RouterLink, HeroScene, Reveal, Logo, FeatureFragment, ProductBoard, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.html',
  styleUrl: './landing.scss'
})
export class Landing implements OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly figuresSection = viewChild<ElementRef<HTMLElement>>('figuresRef');

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly year = new Date().getFullYear();

  /** Chaque fonctionnalité est illustrée par un fragment de la vraie interface. */
  protected readonly features = [
    { kind: 'board' as FeatureKind, title: 'Kanban au glisser-déposer', text: 'Le statut et la position d’une carte déplacée sont enregistrés, à la souris comme au clavier.' },
    { kind: 'filters' as FeatureKind, title: 'Filtres et recherche', text: 'Par projet, priorité, personne ou échéance, avec des vues partageables par lien.' },
    { kind: 'priority' as FeatureKind, title: 'Priorités et échéances', text: 'Quatre niveaux de priorité et des retards signalés sur chaque carte.' },
    { kind: 'team' as FeatureKind, title: 'Équipes et assignation', text: 'Invitez vos collaborateurs, assignez chaque tâche et équilibrez la charge.' },
    { kind: 'chart' as FeatureKind, title: 'Tableau de bord', text: 'Avancement, répartition par statut et tâches terminées sur 14 jours.' },
    { kind: 'activity' as FeatureKind, title: 'Activité et notifications', text: 'L’historique de chaque action, et des notifications pour ce qui vous concerne.' }
  ];

  /** L'équipe de démonstration créée par la seed (mêmes noms, fonctions et portraits). */
  protected readonly team = [
    { name: 'Alex Morgan', job: 'Chef de produit', photo: 'men/32' },
    { name: 'Inès Laurent', job: 'Directrice artistique', photo: 'women/44' },
    { name: 'Yassine Ben Ali', job: 'Ingénieur back-end', photo: 'men/75' },
    { name: 'Camille Moreau', job: 'Développeuse front-end', photo: 'women/68' },
    { name: 'Omar Haddad', job: 'Ingénieur qualité', photo: 'men/46' },
    { name: 'Léa Dubois', job: 'Responsable marketing', photo: 'women/65' },
    { name: 'Nadia Karim', job: 'Analyste de données', photo: 'women/79' }
  ].map(member => ({ ...member, photo: `https://randomuser.me/api/portraits/${member.photo}.jpg` }));

  protected readonly figures: Figure[] = [
    { value: 4, suffix: '', label: 'étapes de flux, de « À faire » à « Terminé »' },
    { value: 38, suffix: '', label: 'tâches de démonstration prêtes à explorer' },
    { value: 7, suffix: '', label: 'comptes de test pour simuler une équipe' },
    { value: 100, suffix: ' %', label: 'du tableau utilisable au clavier' }
  ];

  protected readonly counts = signal(this.figures.map(() => 0));

  private cleanup: (() => void)[] = [];

  constructor() {
    afterNextRender(() => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.watchScroll(reduceMotion);
      this.watchFigures(reduceMotion);
    });
  }

  ngOnDestroy(): void {
    this.cleanup.forEach(fn => fn());
  }

  /**
   * Une seule écoute du défilement (passive, limitée à une frame) qui
   * expose la progression en variables CSS ; les transformations sont
   * ensuite entièrement gérées par le CSS (composition GPU).
   */
  private watchScroll(reduceMotion: boolean): void {
    let ticking = false;
    const preview = this.host.querySelector<HTMLElement>('.preview');

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const vh = window.innerHeight;
      this.scrolled.set(y > 24);

      if (reduceMotion) return;

      this.host.style.setProperty('--hero-progress', Math.min(1, y / vh).toFixed(3));

      if (preview) {
        const rect = preview.getBoundingClientRect();
        const progress = 1 - Math.min(1, Math.max(0, (rect.top - vh * 0.15) / (vh * 0.75)));
        this.host.style.setProperty('--preview-progress', progress.toFixed(3));
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    this.cleanup.push(() => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    });
    update();
  }

  /** Compteurs animés au premier affichage de la section chiffres. */
  private watchFigures(reduceMotion: boolean): void {
    const section = this.figuresSection()?.nativeElement;
    if (!section) return;

    const run = () => {
      if (reduceMotion) {
        this.counts.set(this.figures.map(figure => figure.value));
        return;
      }

      const start = performance.now();
      const duration = 1400;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        this.counts.set(this.figures.map(figure => Math.round(figure.value * eased)));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        run();
        observer.disconnect();
      }
    }, { threshold: 0.4 });

    observer.observe(section);
    this.cleanup.push(() => observer.disconnect());
  }
}
