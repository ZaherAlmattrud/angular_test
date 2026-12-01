import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
} from '@angular/router';

const SEQUENCE_RESOLVE_AT_MS = 4_920;
const SEQUENCE_RESET_AT_MS = 7_750;

/**
 * Global navigation feedback for page changes.
 *
 * A page is identified by the first two primary URL segments. This means
 * `/admin/employees` -> `/admin/leaves` displays the transition, while
 * `/admin/employees` -> `/admin/employees/new`, query changes and fragments
 * stay within the current page and do not display it.
 */
@Component({
  selector: 'app-route-transition-loader',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (isVisible()) {
      <div
        class="pointer-events-none fixed inset-x-0 top-0 z-[9999]
               flex flex-col items-center"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label="جارٍ تحميل الصفحة"
      >
        <!-- Progress: Forest (light), Wheat (dark). Always at viewport top. -->
        <div
          class="relative h-[5px] w-full overflow-hidden
                 bg-primary/15 text-primary
                 dark:bg-secondary/15 dark:text-secondary"
          aria-hidden="true"
        >
          <svg
            class="block h-full w-full"
            viewBox="0 0 100 5"
            preserveAspectRatio="none"
            focusable="false"
          >
            <rect
              class="fill-current motion-reduce:hidden"
              x="100"
              y="0"
              width="38"
              height="5"
              rx="2.5"
            >
              <animate
                attributeName="x"
                values="100;-38"
                dur="0.9s"
                repeatCount="indefinite"
              />
            </rect>
            <rect
              class="hidden fill-current motion-reduce:block"
              x="0"
              y="0"
              width="100"
              height="5"
            />
          </svg>
        </div>

        <!-- Rounded isosceles trapezoid. Compact on mobile. -->
        <div
          class="relative h-10 w-[min(13rem,calc(100vw-1rem))]
                 sm:h-11 sm:w-[15rem]
                 translate-y-0 opacity-100
                 transition-[transform,opacity] duration-200 ease-out
                 starting:-translate-y-3 starting:opacity-0
                 motion-reduce:transition-none"
          dir="rtl"
        >
          <svg
            class="pointer-events-none absolute inset-0 size-full
                   overflow-visible text-primary dark:text-secondary
                   drop-shadow-[0_4px_8px_color-mix(in_srgb,currentColor_24%,transparent)]"
            viewBox="0 0 248 44"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M0 0 H248 L230 35 Q228 44 218 44 H30 Q20 44 18 35 Z"
              fill="var(--popover)"
              stroke="var(--border-subtle)"
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
          </svg>

          <div
            class="relative z-10 flex h-full items-center justify-center
                   gap-2 px-4 pb-1 text-popover-foreground"
            dir="rtl"
          >
            <span
              class="size-3.5 shrink-0 animate-spin rounded-full border-2
                     border-primary/20 border-t-primary
                     dark:border-secondary/20 dark:border-t-secondary
                     motion-reduce:animate-none"
              aria-hidden="true"
            ></span>

            <span
              class="shrink-0 whitespace-nowrap text-xs font-medium leading-5
                         sm:text-[0.8125rem]"
            >
              جارٍ تحميل الصفحة
            </span>

            <!-- Dots are geometrically RTL: right, center, left. -->
            <svg
              class="size-5 shrink-0 text-primary dark:text-secondary"
              viewBox="0 0 20 20"
              aria-hidden="true"
              focusable="false"
            >
              <g class="motion-reduce:hidden">
                <circle cx="16" cy="11" r="1.5" fill="currentColor" opacity="1">
                  <animate
                    attributeName="opacity"
                    values="1;1;1;0;1"
                    keyTimes="0;0.25;0.5;0.75;1"
                    calcMode="discrete"
                    dur="1.05s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle cx="10" cy="11" r="1.5" fill="currentColor" opacity="0">
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0;0"
                    keyTimes="0;0.25;0.5;0.75;1"
                    calcMode="discrete"
                    dur="1.05s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle cx="4" cy="11" r="1.5" fill="currentColor" opacity="0">
                  <animate
                    attributeName="opacity"
                    values="0;0;1;0;0"
                    keyTimes="0;0.25;0.5;0.75;1"
                    calcMode="discrete"
                    dur="1.05s"
                    repeatCount="indefinite"
                  />
                </circle>
              </g>
              <g class="hidden motion-reduce:block">
                <circle cx="16" cy="11" r="1.5" fill="currentColor" />
                <circle cx="10" cy="11" r="1.5" fill="currentColor" />
                <circle cx="4" cy="11" r="1.5" fill="currentColor" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    }
  `,
})
export class RouteTransitionLoader {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isVisible = signal(false);
  protected readonly isResolving = signal(false);

  private settledUrl = this.router.url;
  private activeNavigationId: number | null = null;
  private resolveTimer: ReturnType<typeof setTimeout> | null = null;
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.handleNavigationStart(event);
          return;
        }

        if (event instanceof NavigationEnd) {
          this.settledUrl = event.urlAfterRedirects;
          this.completeTransition(event.id);
          return;
        }

        if (
          event instanceof NavigationCancel ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped
        ) {
          this.completeTransition(event.id);
        }
      });

    this.destroyRef.onDestroy(() => this.clearTimers());
  }

  private handleNavigationStart(event: NavigationStart): void {
    if (this.pageKey(this.settledUrl) === this.pageKey(event.url)) {
      return;
    }

    this.clearTimers();
    this.activeNavigationId = event.id;
    this.isResolving.set(false);
    this.isVisible.set(true);
    this.scheduleSequence();
  }

  private completeTransition(navigationId: number): void {
    if (this.activeNavigationId !== navigationId) {
      return;
    }

    this.hideTransition();
  }

  private scheduleSequence(): void {
    this.resolveTimer = setTimeout(() => {
      this.isResolving.set(true);
    }, SEQUENCE_RESOLVE_AT_MS);

    this.resetTimer = setTimeout(() => {
      if (this.activeNavigationId === null) {
        return;
      }

      this.clearTimers();
      this.isResolving.set(false);
      this.scheduleSequence();
    }, SEQUENCE_RESET_AT_MS);
  }

  private hideTransition(): void {
    this.clearTimers();
    this.isVisible.set(false);
    this.isResolving.set(false);
    this.activeNavigationId = null;
  }

  private pageKey(url: string): string {
    try {
      const tree = this.router.parseUrl(url);
      const primarySegments = tree.root.children['primary']?.segments ?? [];

      return primarySegments
        .slice(0, 2)
        .map((segment) => segment.path)
        .join('/');
    } catch {
      return url.split(/[?#]/, 1)[0];
    }
  }

  private clearTimers(): void {
    if (this.resolveTimer !== null) {
      clearTimeout(this.resolveTimer);
      this.resolveTimer = null;
    }

    if (this.resetTimer !== null) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
  }
}
