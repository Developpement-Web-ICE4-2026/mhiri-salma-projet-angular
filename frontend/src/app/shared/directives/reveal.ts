import {
  Directive, ElementRef, OnDestroy, afterNextRender, inject, input, numberAttribute
} from '@angular/core';

/**
 * Révèle un élément à son entrée dans le viewport (classe .is-visible).
 * Un seul IntersectionObserver partagé ; sans support, l'élément est visible.
 */
@Directive({
  selector: '[reveal]',
  host: {
    class: 'reveal',
    '[style.--reveal-delay]': 'reveal() + "ms"'
  }
})
export class Reveal implements OnDestroy {
  private static observer: IntersectionObserver | null = null;
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;

  /** Délai d'apparition en ms : <div reveal="120"> */
  readonly reveal = input(0, { transform: (value: unknown) => numberAttribute(value, 0) });

  constructor() {
    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        this.element.classList.add('is-visible');
        return;
      }

      Reveal.observer ??= new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              Reveal.observer?.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
      );

      Reveal.observer.observe(this.element);
    });
  }

  ngOnDestroy(): void {
    Reveal.observer?.unobserve(this.element);
  }
}
