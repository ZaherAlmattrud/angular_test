import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  type ResolveFn,
  type Routes,
} from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  MoeBreadcrumb,
  type MoeBreadcrumbItem,
  type MoeBreadcrumbMeta,
} from './breadcrumb';

/* =========================================================
   Test pages
   ========================================================= */
@Component({
  selector: 'moe-test-empty-page',
  standalone: true,
  template: '',
})
class EmptyPage {}

@Component({
  selector: 'moe-test-other-page',
  standalone: true,
  template: '',
})
class OtherPage {}
/* =========================================================
   Dynamic breadcrumb resolver
   ========================================================= */

const projectBreadcrumbResolver: ResolveFn<MoeBreadcrumbMeta> = (route) => {
  const projectId = route.paramMap.get('projectId');

  return {
    label: `Project ${projectId}`,
  };
};

/* =========================================================
   Test routes
   ========================================================= */

const routes: Routes = [
  {
    path: '',

    data: {
      breadcrumb: 'Home',
    },

    children: [
      {
        path: 'projects',

        data: {
          breadcrumb: 'Projects',
        },

        children: [
          {
            path: ':projectId',

            resolve: {
              breadcrumb: projectBreadcrumbResolver,
            },

            children: [
              {
                path: 'settings',

                data: {
                  breadcrumb: 'Settings',
                },

                component: EmptyPage,
              },
            ],
          },
        ],
      },

      {
        path: 'administration',

        data: {
          breadcrumb: 'Administration',
        },

        children: [
          {
            path: 'internal',

            data: {
              breadcrumb: false,
            },

            children: [
              {
                path: 'users',

                data: {
                  breadcrumb: 'Users',
                },

                component: EmptyPage,
              },
            ],
          },
        ],
      },

      {
        path: 'reports',

        data: {
          breadcrumb: 'Reports',
        },

        component: OtherPage,
      },
    ],
  },
];

/* =========================================================
   Spec
   ========================================================= */

describe('MoeBreadcrumb', () => {
  let fixture: ComponentFixture<MoeBreadcrumb>;

  let component: MoeBreadcrumb;

  let router: Router;

  const nativeElement = (): HTMLElement => fixture.nativeElement;

  const nav = (): HTMLElement | null =>
    nativeElement().querySelector('.moe-breadcrumb');

  const labels = (): string[] =>
    Array.from(
      nativeElement().querySelectorAll<HTMLElement>('.moe-breadcrumb__label'),
    ).map((element) => element.textContent?.trim() ?? '');

  const links = (): HTMLAnchorElement[] =>
    Array.from(
      nativeElement().querySelectorAll<HTMLAnchorElement>(
        'a.moe-breadcrumb__link',
      ),
    );

  const current = (): HTMLElement | null =>
    nativeElement().querySelector('.moe-breadcrumb__current');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeBreadcrumb],

      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);

    fixture = TestBed.createComponent(MoeBreadcrumb);

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  /* =====================================================
       Rendering
       ===================================================== */

  it('creates', () => {
    expect(component).toBeTruthy();

    expect(nativeElement().getAttribute('data-moe-component')).toBe(
      'breadcrumb',
    );
  });

  it('does not render the nav when there are no items', () => {
    fixture.componentRef.setInput('items', []);

    fixture.detectChanges();

    expect(nav()).toBeNull();
  });

  /* =====================================================
       Route metadata
       ===================================================== */

  it('builds breadcrumbs from nested route metadata', async () => {
    await router.navigateByUrl('/projects/42/settings');

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Projects', 'Project 42', 'Settings']);
  });

  it('uses the real nested URL for generated breadcrumb links', async () => {
    await router.navigateByUrl('/projects/42/settings');

    fixture.detectChanges();

    const breadcrumbLinks = links();

    expect(breadcrumbLinks).toHaveLength(3);

    expect(breadcrumbLinks[0].getAttribute('href')).toBe('/');

    expect(breadcrumbLinks[1].getAttribute('href')).toBe('/projects');

    expect(breadcrumbLinks[2].getAttribute('href')).toBe('/projects/42');
  });

  it('renders the last route as the current page instead of a link', async () => {
    await router.navigateByUrl('/projects/42/settings');

    fixture.detectChanges();

    const currentPage = current();

    expect(currentPage).not.toBeNull();

    expect(currentPage?.textContent).toContain('Settings');

    expect(currentPage?.getAttribute('aria-current')).toBe('page');

    expect(links().some((link) => link.textContent?.includes('Settings'))).toBe(
      false,
    );
  });

  /* =====================================================
       Dynamic resolved metadata
       ===================================================== */

  it('supports breadcrumb labels resolved from route parameters', async () => {
    await router.navigateByUrl('/projects/987/settings');

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Projects', 'Project 987', 'Settings']);
  });

  /* =====================================================
       breadcrumb: false
       ===================================================== */

  it('skips routes whose breadcrumb metadata is false', async () => {
    await router.navigateByUrl('/administration/internal/users');

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Administration', 'Users']);

    expect(labels()).not.toContain('internal');
  });

  /* =====================================================
       Navigation changes
       ===================================================== */

  it('updates automatically after navigation', async () => {
    await router.navigateByUrl('/reports');

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Reports']);

    await router.navigateByUrl('/projects/12/settings');

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Projects', 'Project 12', 'Settings']);
  });

  /* =====================================================
       Manual items
       ===================================================== */

  it('uses manually supplied items instead of route metadata', async () => {
    await router.navigateByUrl('/projects/42/settings');

    fixture.componentRef.setInput('items', [
      {
        label: 'Manual Home',
        route: '/',
      },
      {
        label: 'Manual Section',
        route: '/manual',
      },
      {
        label: 'Manual Current',
      },
    ] satisfies readonly MoeBreadcrumbItem[]);

    fixture.detectChanges();

    expect(labels()).toEqual([
      'Manual Home',
      'Manual Section',
      'Manual Current',
    ]);
  });

  it('supports external href items', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Documentation',
        href: 'https://example.com/docs',
      },
      {
        label: 'Current page',
      },
    ] satisfies readonly MoeBreadcrumbItem[]);

    fixture.detectChanges();

    const anchor = links()[0];

    expect(anchor.textContent).toContain('Documentation');

    expect(anchor.getAttribute('href')).toBe('https://example.com/docs');
  });

  it('renders disabled items as non-interactive nodes', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Locked section',
        route: '/locked',
        disabled: true,
      },
      {
        label: 'Current page',
      },
    ] satisfies readonly MoeBreadcrumbItem[]);

    fixture.detectChanges();

    const disabled = nativeElement().querySelector<HTMLElement>(
      '.moe-breadcrumb__disabled',
    );

    expect(disabled).not.toBeNull();

    expect(disabled?.textContent).toContain('Locked section');

    expect(disabled?.getAttribute('aria-disabled')).toBe('true');

    expect(
      Array.from(links()).some((link) =>
        link.textContent?.includes('Locked section'),
      ),
    ).toBe(false);
  });

  /* =====================================================
       Home item
       ===================================================== */

  it('prepends a home item when homeItem is supplied', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Projects',
        route: '/projects',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.componentRef.setInput('homeItem', {
      label: 'Home',
      route: '/',
    });

    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Projects', 'Current']);
    expect(
      nativeElement().querySelector(
        '.moe-breadcrumb__item:first-child .moe-breadcrumb__icon ng-icon',
      ),
    ).not.toBeNull();
  });

  /* =====================================================
       Accessibility
       ===================================================== */

  it('uses the provided aria label', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.componentRef.setInput('ariaLabel', 'Page navigation');

    fixture.detectChanges();

    expect(nav()?.getAttribute('aria-label')).toBe('Page navigation');
  });

  it('marks only the final breadcrumb as aria-current page', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Projects',
        route: '/projects',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.detectChanges();

    const currentPages = nativeElement().querySelectorAll(
      '[aria-current="page"]',
    );

    expect(currentPages).toHaveLength(1);

    expect(currentPages[0].textContent).toContain('Current');
  });

  /* =====================================================
       Direction
       ===================================================== */

  it('supports RTL direction', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'الرئيسية',
        route: '/',
      },
      {
        label: 'المشاريع',
      },
    ]);

    fixture.componentRef.setInput('direction', 'rtl');

    fixture.detectChanges();

    expect(nav()?.getAttribute('dir')).toBe('rtl');
    expect(
      nativeElement()
        .querySelector('.moe-breadcrumb__separator')
        ?.querySelector('ng-icon'),
    ).not.toBeNull();
  });

  it('supports LTR direction', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Projects',
      },
    ]);

    fixture.componentRef.setInput('direction', 'ltr');

    fixture.detectChanges();

    expect(nav()?.getAttribute('dir')).toBe('ltr');
    expect(
      nativeElement()
        .querySelector('.moe-breadcrumb__separator')
        ?.querySelector('ng-icon'),
    ).not.toBeNull();
  });

  /* =====================================================
       Sizes
       ===================================================== */

  it('uses small size by default', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.detectChanges();

    const list = nativeElement().querySelector('.moe-breadcrumb__list');

    expect(list?.classList).not.toContain('moe-breadcrumb__list--md');
  });

  it('applies medium size', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.componentRef.setInput('size', 'md');

    fixture.detectChanges();

    const list = nativeElement().querySelector('.moe-breadcrumb__list');

    expect(list?.classList).toContain('moe-breadcrumb__list--md');
  });

  /* =====================================================
       Long paths / mobile markup
       ===================================================== */

  it('adds mobile-hidden classes to intermediate items in long paths', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Administration',
        route: '/administration',
      },
      {
        label: 'Users',
        route: '/administration/users',
      },
      {
        label: 'Create user',
      },
    ]);

    fixture.detectChanges();

    const hiddenItems = nativeElement().querySelectorAll(
      '.moe-breadcrumb__item--mobile-hidden',
    );

    expect(hiddenItems).toHaveLength(1);

    expect(hiddenItems[0].textContent).toContain('Administration');
  });

  it('renders a mobile ellipsis for long paths', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'One',
        route: '/one',
      },
      {
        label: 'Two',
        route: '/one/two',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.detectChanges();

    expect(
      nativeElement().querySelector('.moe-breadcrumb__mobile-ellipsis'),
    ).not.toBeNull();
  });

  it('does not render a mobile ellipsis for three or fewer items', () => {
    fixture.componentRef.setInput('items', [
      {
        label: 'Home',
        route: '/',
      },
      {
        label: 'Projects',
        route: '/projects',
      },
      {
        label: 'Current',
      },
    ]);

    fixture.detectChanges();

    expect(
      nativeElement().querySelector('.moe-breadcrumb__mobile-ellipsis'),
    ).toBeNull();
  });
});
