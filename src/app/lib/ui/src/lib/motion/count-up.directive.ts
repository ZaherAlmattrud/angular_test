import {
  afterNextRender,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  numberAttribute,
  OnDestroy,
  signal,
} from '@angular/core';

@Directive({
  // Support the legacy app selector and the shared-library selector.
  selector: '[moeCountUp], [appCountUp]',
  standalone: true,
  host: {
    '[textContent]': 'displayValue()',
  },
})
export class CountUpDirective implements OnDestroy {
  readonly countUpValue = input.required<number>();

  readonly countUpSuffix = input('');

  readonly countUpDuration = input(500, {
    transform: numberAttribute,
  });

  protected readonly displayValue = signal('0');

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;

  private readonly ready = signal(false);

  private browserWindow: Window | null = null;

  private reducedMotion = false;

  private observer: IntersectionObserver | null = null;

  private animationFrameId: number | null = null;

  private currentValue = 0;

  private readonly numberFormatter = new Intl.NumberFormat('en-US');

  constructor() {
    /*
     * React to every target-value change,
     * but only after the element has become
     * visible at least once.
     */
    effect(() => {
      const target = this.countUpValue();

      const ready = this.ready();

      if (!ready) {
        return;
      }

      this.animateTo(target);
    });

    afterNextRender(() => {
      const browserWindow = this.element.ownerDocument.defaultView;

      if (!browserWindow) {
        return;
      }

      this.browserWindow = browserWindow;

      this.reducedMotion = browserWindow.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      if (this.reducedMotion || !browserWindow.IntersectionObserver) {
        this.ready.set(true);
        return;
      }
      const observer = new browserWindow.IntersectionObserver(
        (entries: IntersectionObserverEntry[]) => {
          if (!entries.some((entry) => entry.isIntersecting)) {
            return;
          }

          observer.disconnect();
          this.observer = null;

          this.ready.set(true);
        },
        {
          threshold: 0.35,
        },
      );

      this.observer = observer;

      observer.observe(this.element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();

    if (this.browserWindow && this.animationFrameId !== null) {
      this.browserWindow.cancelAnimationFrame(this.animationFrameId);
    }
  }

  private animateTo(requestedTarget: number): void {
    const browserWindow = this.browserWindow;

    if (!browserWindow) {
      return;
    }

    const target = Math.max(0, requestedTarget);

    if (this.animationFrameId !== null) {
      browserWindow.cancelAnimationFrame(this.animationFrameId);

      this.animationFrameId = null;
    }

    if (this.reducedMotion) {
      this.currentValue = target;

      this.displayValue.set(this.formatValue(target));

      return;
    }

    const startValue = this.currentValue;

    const difference = target - startValue;

    if (difference === 0) {
      this.displayValue.set(this.formatValue(target));

      return;
    }

    const duration = Math.max(1, this.countUpDuration());

    const startedAt = browserWindow.performance.now();

    const update = (timestamp: number) => {
      const progress = Math.min((timestamp - startedAt) / duration, 1);

      const eased = 1 - Math.pow(1 - progress, 3);

      const value = Math.round(startValue + difference * eased);

      this.currentValue = value;

      this.displayValue.set(this.formatValue(value));

      if (progress < 1) {
        this.animationFrameId = browserWindow.requestAnimationFrame(update);

        return;
      }

      this.currentValue = target;

      this.displayValue.set(this.formatValue(target));

      this.animationFrameId = null;
    };

    this.animationFrameId = browserWindow.requestAnimationFrame(update);
  }

  private formatValue(value: number): string {
    return `${this.numberFormatter.format(value)}${this.countUpSuffix()}`;
  }
}
