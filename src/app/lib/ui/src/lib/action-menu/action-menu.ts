import { DOCUMENT } from '@angular/common';

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  EventEmitter,
  Input,
  Output,
  ViewEncapsulation,
  booleanAttribute,
  effect,
  inject,
  viewChild,
} from '@angular/core';

import { BidiModule } from '@angular/cdk/bidi';

import {
  CdkConnectedOverlay,
  type ConnectedPosition,
  Overlay,
  OverlayModule,
  ScrollStrategy,
} from '@angular/cdk/overlay';

import { Menu, MenuContent, MenuItem, MenuTrigger } from '@angular/aria/menu';

/* =========================================================
   Types
   ========================================================= */

export type MoeActionMenuAlign = 'start' | 'end';

export type MoeActionMenuDirection = 'ltr' | 'rtl';

export type MoeActionMenuItemTone = 'default' | 'danger';

/* =========================================================
   Menu item
   ========================================================= */

@Directive({
  selector: '[moeActionMenuItem]',
  standalone: true,

  hostDirectives: [
    {
      directive: MenuItem,

      inputs: ['value', 'disabled', 'searchTerm: typeaheadLabel', 'role'],
    },
  ],

  host: {
    class: 'moe-action-menu__item',

    '[class.is-danger]': `tone === 'danger'`,

    '[class.is-checked]': 'isSelectionItem && checked',

    '[class.is-disabled]': 'ariaItem.disabled()',

    '[attr.disabled]': `ariaItem.disabled() ? '' : null`,

    '[attr.aria-checked]': 'isSelectionItem ? checked : null',
  },
})
export class MoeActionMenuItem {
  protected readonly ariaItem = inject(MenuItem, {
    self: true,
  });

  @Input()
  tone: MoeActionMenuItemTone = 'default';

  /**
   * Controls the selected state of checkbox and radio menu items.
   * The parent keeps ownership of the state and updates it after selection.
   */
  @Input({ transform: booleanAttribute })
  checked = false;

  protected get isSelectionItem(): boolean {
    return this.ariaItem.role() !== 'menuitem';
  }
}

/* =========================================================
   Action menu
   ========================================================= */

@Component({
  selector: 'moe-action-menu',

  standalone: true,

  imports: [BidiModule, MenuContent, MenuTrigger, OverlayModule],

  /*
   * Important:
   *
   * Projected MoeActionMenuItem directives need to resolve
   * Angular Aria's MENU_COMPONENT provider.
   *
   * Keeping Menu as a host directive allows projected
   * menu items to find their parent menu.
   */
  hostDirectives: [Menu],

  host: {
    class: 'moe-action-menu-host',

    'data-moe-component': 'action-menu',

    '[class.moe-action-menu-host--open]': 'open',

    '[class.moe-action-menu-host--disabled]': 'disabled',

    /*
     * Menu is technically attached to our component host
     * for DI purposes.
     *
     * The actual visual/semantic menu is the overlay panel,
     * so suppress Menu's host attributes here.
     */
    '[attr.role]': 'null',

    '[attr.id]': 'null',

    '[attr.tabindex]': 'null',

    '[attr.aria-disabled]': 'null',

    '[attr.data-visible]': 'null',
  },

  templateUrl: './action-menu.html',

  styleUrl: './action-menu.css',

  encapsulation: ViewEncapsulation.None,

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeActionMenu {
  /* =======================================================
     Dependencies
     ======================================================= */

  private readonly document = inject(DOCUMENT);

  private readonly overlay = inject(Overlay);

  private readonly destroyRef = inject(DestroyRef);

  /* =======================================================
     Angular Aria
     ======================================================= */

  protected readonly trigger = viewChild<MenuTrigger<unknown>>('trigger');

  protected readonly ariaMenu = inject<Menu<unknown>>(Menu, {
    self: true,
  });

  /* =======================================================
     Connected overlay
     ======================================================= */

  protected readonly connectedOverlay =
    viewChild<CdkConnectedOverlay>('connectedOverlay');

  /*
   * We deliberately don't use reposition().
   *
   * reposition() depends on CDK knowing about scrolling
   * containers.
   *
   * A reusable component shouldn't require the consuming
   * application to add cdkScrollable to its layout.
   *
   * Instead we observe all scroll events in capture phase
   * and tell the overlay to recalculate itself.
   */
  protected readonly overlayScrollStrategy: ScrollStrategy =
    this.overlay.scrollStrategies.noop();

  /* =======================================================
     Internal state
     ======================================================= */

  private disabledValue = false;

  private lastOpenState = false;

  private scrollListening = false;

  private scrollFrame: number | null = null;

  /* =======================================================
     Scroll listener
     ======================================================= */

  private readonly documentScrollHandler = (): void => {
    if (this.scrollFrame !== null) {
      return;
    }

    const window = this.document.defaultView;

    if (!window) {
      return;
    }

    this.scrollFrame = window.requestAnimationFrame(() => {
      this.scrollFrame = null;

      this.updateOverlayPosition();
    });
  };

  /* =======================================================
     Inputs
     ======================================================= */

  @Input({
    transform: booleanAttribute,
  })
  set open(value: boolean) {
    queueMicrotask(() => {
      const trigger = this.trigger();

      if (!trigger) {
        return;
      }

      if (value && !this.disabled) {
        trigger.open();
      } else {
        trigger.close();
      }
    });
  }

  get open(): boolean {
    return this.trigger()?.expanded() ?? false;
  }

  @Input({
    transform: booleanAttribute,
  })
  set disabled(value: boolean) {
    this.disabledValue = value;

    if (value) {
      this.close();
    }
  }

  get disabled(): boolean {
    return this.disabledValue;
  }

  @Input()
  ariaLabel = 'More actions';

  @Input()
  menuLabel: string | null = null;

  @Input()
  title: string | null = null;

  @Input()
  align: MoeActionMenuAlign = 'end';

  @Input()
  direction: MoeActionMenuDirection = 'ltr';

  @Input()
  panelWidth: string | null = '15rem';

  @Input()
  panelMaxWidth = 'calc(100vw - 1rem)';

  /* =======================================================
     Outputs
     ======================================================= */

  @Output()
  readonly openChange = new EventEmitter<boolean>();

  @Output()
  readonly itemSelected = new EventEmitter<unknown>();

  /* =======================================================
     Positioning
     ======================================================= */

  /**
   * Order is intentional.
   *
   * 1. Preferred horizontal alignment below.
   * 2. Opposite horizontal alignment below.
   * 3. Preferred horizontal alignment above.
   * 4. Opposite horizontal alignment above.
   *
   * This makes horizontal flipping happen before vertical
   * flipping.
   */
  protected get positions(): ConnectedPosition[] {
    const preferredX = this.align;

    const fallbackX: MoeActionMenuAlign =
      preferredX === 'start' ? 'end' : 'start';

    return [
      /* Preferred horizontally — below */
      {
        originX: preferredX,

        originY: 'bottom',

        overlayX: preferredX,

        overlayY: 'top',

        offsetY: 2,
      },

      /* Opposite horizontally — below */
      {
        originX: fallbackX,

        originY: 'bottom',

        overlayX: fallbackX,

        overlayY: 'top',

        offsetY: 2,
      },

      /* Preferred horizontally — above */
      {
        originX: preferredX,

        originY: 'top',

        overlayX: preferredX,

        overlayY: 'bottom',

        offsetY: -2,
      },

      /* Opposite horizontally — above */
      {
        originX: fallbackX,

        originY: 'top',

        overlayX: fallbackX,

        overlayY: 'bottom',

        offsetY: -2,
      },
    ];
  }

  /* =======================================================
     Constructor
     ======================================================= */

  constructor() {
    /*
     * Forward Angular Aria selection through the Moe API.
     */
    const itemSelectedSubscription = this.ariaMenu.itemSelected.subscribe(
      (value) => {
        this.itemSelected.emit(value);
      },
    );

    this.destroyRef.onDestroy(() => {
      itemSelectedSubscription.unsubscribe();

      this.stopScrollTracking();
    });

    /*
     * Mirror MenuTrigger's state through (openChange).
     */
    effect(() => {
      const open = this.trigger()?.expanded() ?? false;

      if (open === this.lastOpenState) {
        return;
      }

      this.lastOpenState = open;

      this.openChange.emit(open);
    });
  }

  /* =======================================================
     Angular Aria event bridge
     ======================================================= */

  /**
   * The actual menu DOM element lives inside the overlay,
   * while Angular Aria's Menu directive lives on the
   * MoeActionMenu host so projected MenuItems can resolve
   * their parent.
   *
   * Therefore forward panel events into Menu's pattern.
   *
   * Note:
   * `_pattern` is currently an Angular Aria implementation
   * detail. Keep this isolated here so it can be replaced
   * easily if Angular exposes an official projected-content
   * bridge later.
   */

  protected onMenuClick(event: MouseEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onClick(event);
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onKeydown(event);
  }

  protected onMenuMouseOver(event: MouseEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onMouseOver(event);
  }

  protected onMenuMouseOut(event: MouseEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onMouseOut(event);
  }

  protected onMenuFocusIn(event: FocusEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onFocusIn();
  }

  protected onMenuFocusOut(event: FocusEvent): void {
    event.stopPropagation();

    this.ariaMenu._pattern.onFocusOut(event);
  }

  /* =======================================================
     Overlay lifecycle
     ======================================================= */

  protected onOverlayAttach(): void {
    this.startScrollTracking();

    /*
     * Run once after rendering so CDK measures the final
     * panel dimensions.
     */
    queueMicrotask(() => {
      this.updateOverlayPosition();
    });
  }

  protected onOverlayDetach(): void {
    this.stopScrollTracking();

    this.trigger()?.close();
  }

  protected onOutsideClick(): void {
    this.close();
  }

  /* =======================================================
     Scroll tracking
     ======================================================= */

  private startScrollTracking(): void {
    if (this.scrollListening) {
      return;
    }

    this.scrollListening = true;

    /*
     * Scroll does not bubble normally.
     *
     * Capture phase lets us hear scrolling from arbitrary
     * overflow:auto / overflow:scroll ancestors.
     */
    this.document.addEventListener(
      'scroll',

      this.documentScrollHandler,

      {
        capture: true,

        passive: true,
      },
    );
  }

  private stopScrollTracking(): void {
    if (!this.scrollListening) {
      return;
    }

    this.scrollListening = false;

    this.document.removeEventListener(
      'scroll',

      this.documentScrollHandler,

      true,
    );

    const window = this.document.defaultView;

    if (window && this.scrollFrame !== null) {
      window.cancelAnimationFrame(this.scrollFrame);

      this.scrollFrame = null;
    }
  }

  private updateOverlayPosition(): void {
    const overlay = this.connectedOverlay();

    if (!overlay || !overlay.open) {
      return;
    }

    /*
     * CDK still owns all geometry.
     *
     * We only tell it that something moved.
     */
    overlay.overlayRef.updatePosition();
  }

  /* =======================================================
     Public API
     ======================================================= */

  openMenu(): void {
    if (this.disabled) {
      return;
    }

    this.trigger()?.open();
  }

  close(): void {
    this.trigger()?.close();
  }

  toggle(): void {
    if (this.disabled) {
      return;
    }

    if (this.open) {
      this.close();
    } else {
      this.openMenu();
    }
  }
}
