import { DOCUMENT } from '@angular/common';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  afterNextRender,
  Component,
  DestroyRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './footer/footer';
import { Header } from './header/header';
import { Sidebar } from './sidebar/sidebar';

@Component({
  selector: 'app-layout',
  imports: [Header, Footer, RouterOutlet, Sidebar, CdkTrapFocus],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class LayoutComponent {
  protected readonly drawerOpen = signal(false);
  protected readonly sidebarCollapsed = signal(false);

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly desktop = this.document.defaultView?.matchMedia?.('(min-width: 80rem)');
  private returnFocus: HTMLElement | null = null;
  private previousBodyOverflow = '';

  private readonly onDesktopChange = (event: MediaQueryListEvent): void => {
    if (event.matches && this.drawerOpen()) {
      this.closeSidebarDrawer(false);
    }
  };

  constructor() {
    this.desktop?.addEventListener('change', this.onDesktopChange);
    this.destroyRef.onDestroy(() => {
      this.desktop?.removeEventListener('change', this.onDesktopChange);
      if (this.drawerOpen()) this.document.body.style.overflow = this.previousBodyOverflow;
    });
  }

  protected openSidebarDrawer(): void {
    if (this.drawerOpen()) return;
    this.returnFocus = this.document.activeElement as HTMLElement | null;
    this.previousBodyOverflow = this.document.body.style.overflow;
    this.document.body.style.overflow = 'hidden';
    this.drawerOpen.set(true);
    afterNextRender(() => this.document.getElementById('sidebar-close')?.focus(), {
      injector: this.injector,
    });
  }

  protected toggleSidebarCollapse(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  protected closeSidebarDrawer(restoreFocus = true): void {
    if (!this.drawerOpen()) return;
    this.drawerOpen.set(false);
    this.document.body.style.overflow = this.previousBodyOverflow;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (restoreFocus && target) {
      afterNextRender(() => target.focus(), { injector: this.injector });
    }
  }
}
