import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerChevronDown,
  tablerChevronLeft,
  tablerHome,
  tablerX,
} from '@ng-icons/tabler-icons';
import { tablerHomeFill } from '@ng-icons/tabler-icons/fill';
import { filter } from 'rxjs';

interface SidebarLink {
  readonly type: 'link';
  readonly label: string;
  readonly route: string;
  readonly icon: string;
  readonly activeIcon: string;
}

interface SidebarGroup {
  readonly type: 'group';
  readonly label: string;
  readonly route: string;
  readonly icon: string;
  readonly activeIcon: string;
  readonly children: readonly { readonly label: string; readonly route: string }[];
}

type SidebarItem = SidebarLink | SidebarGroup;

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, NgIcon],
  providers: [
    provideIcons({
      tablerChevronDown,
      tablerChevronLeft,
      tablerHome,
      tablerHomeFill,
      tablerX,
    }),
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  host: {
    '[class.is-open]': 'drawerOpen()',
    '[class.is-collapsed]': 'collapsed()',
    '[attr.role]': "drawerOpen() ? 'dialog' : null",
    '[attr.aria-modal]': "drawerOpen() ? 'true' : null",
    '[attr.aria-label]': "drawerOpen() ? 'القائمة الرئيسية' : null",
  },
})
export class Sidebar {
  readonly drawerOpen = input(false);
  readonly collapsed = input(false);
  readonly closeDrawer = output<void>();
  readonly toggleCollapse = output<void>();

  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUrl = signal(this.router.url);
  private readonly openSections = new Set<string>();
  private readonly closedSections = new Set<string>();

  // Add links or groups here when the new application has destinations.
  protected readonly sidebarItems: readonly SidebarItem[] = [
    { type: 'link', label: 'الرئيسية', route: '/', icon: 'tablerHome', activeIcon: 'tablerHomeFill' },
    {
    type: 'group',
    label: 'طلبات الترخيص',
    route: '/applications',
    icon: 'tablerHome',
    activeIcon: 'tablerHomeFill',
    children: [
      { label: 'طلباتي', route: '/applications' },
      { label: 'طلب جديد', route: '/applications/new' },
    ],
  },
  ];

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.drawerOpen()) this.closeDrawer.emit();
  }

  protected isActive(path: string, exact = true): boolean {
    this.currentUrl();
    return this.router.isActive(path, {
      paths: exact ? 'exact' : 'subset',
      queryParams: 'ignored',
      fragment: 'ignored',
      matrixParams: 'ignored',
    });
  }

  protected isSectionOpen(section: SidebarGroup): boolean {
    return !this.closedSections.has(section.route) &&
      (this.openSections.has(section.route) || this.isActive(section.route, false));
  }

  protected toggleSection(section: SidebarGroup): void {
    if (this.isSectionOpen(section)) {
      this.openSections.delete(section.route);
      this.closedSections.add(section.route);
    } else {
      this.closedSections.delete(section.route);
      this.openSections.add(section.route);
    }
  }

  protected collapseSidebar(): void {
    if (!this.collapsed()) {
      const active = this.document.activeElement as HTMLElement | null;
      if (active && this.document.getElementById('sidebar_menu')?.contains(active)) active.blur();
    }
    this.toggleCollapse.emit();
  }
}
