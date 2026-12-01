import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  NavigationEnd,
  PRIMARY_OUTLET,
  Router,
  RouterLink,
  type ActivatedRouteSnapshot,
} from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerChevronLeft,
  tablerChevronRight,
  tablerHome,
} from '@ng-icons/tabler-icons';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export type MoeBreadcrumbDirection = 'ltr' | 'rtl';

export type MoeBreadcrumbSize = 'sm' | 'md';

/**
 * Metadata that can be placed on an Angular route.
 *
 * false:
 *   Skip this route from the breadcrumb.
 *
 * string:
 *   Simple breadcrumb label.
 *
 * object:
 *   Extended configuration.
 */
export type MoeBreadcrumbMeta =
  | string
  | false
  | {
      readonly label: string;
      readonly icon?: string;
      readonly disabled?: boolean;
    };

export interface MoeBreadcrumbItem {
  readonly id?: string;

  readonly label: string;

  /**
   * Angular Router destination.
   */
  readonly route?: string | readonly (string | number)[];

  /**
   * Normal external / native URL.
   */
  readonly href?: string;

  readonly disabled?: boolean;

  /**
   * ng-icon name.
   *
   * Register the icon in the consuming application
   * when using custom breadcrumb icons.
   */
  readonly icon?: string;
}

@Component({
  selector: 'moe-breadcrumb',
  standalone: true,

  imports: [RouterLink, NgIcon],

  providers: [
    provideIcons({
      tablerChevronLeft,
      tablerChevronRight,
      tablerHome,
    }),
  ],

  host: {
    'data-moe-component': 'breadcrumb',
  },

  templateUrl: './breadcrumb.html',
  styleUrl: './breadcrumb.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeBreadcrumb {
  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  /**
   * Used only to make the computed route breadcrumbs
   * recalculate after navigation.
   */
  private readonly navigationVersion = signal(0);

  /**
   * Optional manual mode.
   *
   * When supplied, these items are used instead
   * of route metadata.
   */
  readonly items = input<readonly MoeBreadcrumbItem[] | null>(null);

  readonly ariaLabel = input('Breadcrumb');

  readonly direction = input<MoeBreadcrumbDirection>('ltr');

  readonly size = input<MoeBreadcrumbSize>('sm');

  /**
   * Optional manual home item.
   *
   * Leave null when Home is already represented
   * in the route metadata.
   * Uses the Tabler home icon when no icon is supplied.
   */
  readonly homeItem = input<MoeBreadcrumbItem | null>(null);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.navigationVersion.update((value) => value + 1);
      });
  }

  /**
   * Automatically generated items from
   * the active primary route tree.
   */
  protected readonly routeItems = computed<readonly MoeBreadcrumbItem[]>(() => {
    /*
     * Signal dependency.
     */
    this.navigationVersion();

    return this.buildRouteItems();
  });

  /**
   * Manual [items] takes priority.
   *
   * Otherwise use route metadata.
   */
  protected readonly displayItems = computed<readonly MoeBreadcrumbItem[]>(
    () => {
      const suppliedItems = this.items();

      const source = suppliedItems ?? this.routeItems();

      const home = this.homeItem();

      if (!home) {
        return source;
      }

      return [
        {
          ...home,
          icon: home.icon ?? 'tablerHome',
        },
        ...source,
      ];
    },
  );

  private buildRouteItems(): readonly MoeBreadcrumbItem[] {
    const items: MoeBreadcrumbItem[] = [];

    let route: ActivatedRouteSnapshot | null =
      this.router.routerState.snapshot.root;

    const urlSegments: string[] = [];

    while (route) {
      /*
       * Add this route's actual URL segments.
       *
       * For:
       *
       * /projects/42/settings
       *
       * this progressively becomes:
       *
       * /projects
       * /projects/42
       * /projects/42/settings
       */
      if (route.outlet === PRIMARY_OUTLET) {
        for (const segment of route.url) {
          urlSegments.push(segment.path);
        }

        const metadata = route.data['breadcrumb'] as
          | MoeBreadcrumbMeta
          | undefined;

        const item = this.metadataToItem(metadata, urlSegments);

        if (item) {
          items.push(item);
        }
      }

      route =
        route.children.find((child) => child.outlet === PRIMARY_OUTLET) ?? null;
    }

    return items;
  }

  private metadataToItem(
    metadata: MoeBreadcrumbMeta | undefined,

    urlSegments: readonly string[],
  ): MoeBreadcrumbItem | null {
    if (metadata === undefined || metadata === false) {
      return null;
    }

    const route = urlSegments.length > 0 ? `/${urlSegments.join('/')}` : '/';

    if (typeof metadata === 'string') {
      return {
        label: metadata,
        route,
      };
    }

    return {
      label: metadata.label,
      icon: metadata.icon,
      disabled: metadata.disabled,
      route: metadata.disabled ? undefined : route,
    };
  }
}
