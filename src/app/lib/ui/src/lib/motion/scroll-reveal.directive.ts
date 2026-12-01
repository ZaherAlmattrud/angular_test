import {
  afterNextRender,
  Directive,
  ElementRef,
  inject,
  input,
  numberAttribute,
  OnDestroy,
  signal,
} from '@angular/core';

export type ScrollRevealOrigin = 'up' | 'left' | 'right' | 'scale';

@Directive({
  // Support the legacy app selector and the shared-library selector.
  selector: '[moeScrollReveal], [appScrollReveal]',
  standalone: true,
  host: {
    class: 'scroll-reveal',
    '[class.scroll-reveal--visible]': 'revealed()',
    '[attr.data-reveal-origin]': 'revealOrigin()',
    '[style.--scroll-reveal-delay]': 'revealDelay() + "ms"',
  },
})
export class ScrollRevealDirective implements OnDestroy {
  readonly revealOrigin = input<ScrollRevealOrigin>('up');
  readonly revealDelay = input(0, { transform: numberAttribute });

  protected readonly revealed = signal(false);

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private observer: IntersectionObserver | null = null;

  constructor() {
    afterNextRender(() => {
      const browserWindow = this.element.ownerDocument.defaultView;

      if (
        !browserWindow ||
        browserWindow.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !browserWindow.IntersectionObserver
      ) {
        this.revealed.set(true);
        return;
      }

      const observer = new browserWindow.IntersectionObserver(
        (entries: IntersectionObserverEntry[]) => {
          if (!entries.some((entry) => entry.isIntersecting)) {
            return;
          }

          this.revealed.set(true);
          this.observer?.disconnect();
          this.observer = null;
        },
        {
          rootMargin: '0px',
          threshold: 0,
        },
      );

      this.observer = observer;
      observer.observe(this.element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
