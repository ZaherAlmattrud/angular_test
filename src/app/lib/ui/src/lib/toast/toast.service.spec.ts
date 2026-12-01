import '@angular/compiler';
import { Overlay } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { DestroyableInjector, Injector, NgZone } from '@angular/core';
import { ToastHost } from './toast-host';
import { ToastService } from './toast.service';
import {
  TOAST_DEFAULT_DURATION,
  TOAST_VARIANT_DEFAULTS,
  ToastPosition,
  ToastVariant,
  ToastViewModel,
} from './toast.types';

class FakeNgZone {
  run<T>(fn: () => T): T {
    return fn();
  }

  runOutsideAngular<T>(fn: () => T): T {
    return fn();
  }
}

class FakeScrollStrategy {
  readonly attach = vi.fn();
  readonly enable = vi.fn();
  readonly disable = vi.fn();
}

class FakeGlobalPositionStrategy {
  topValue: string | null = null;
  leftValue: string | null = null;

  top(value: string): this {
    this.topValue = value;
    return this;
  }

  left(value: string): this {
    this.leftValue = value;
    return this;
  }
}

class FakeOverlayPositionBuilder {
  constructor(private readonly strategy: FakeGlobalPositionStrategy) {}

  global(): FakeGlobalPositionStrategy {
    return this.strategy;
  }
}

interface FakeOverlayConfig {
  hasBackdrop?: boolean;
  disposeOnNavigation?: boolean;
  positionStrategy?: FakeGlobalPositionStrategy;
  scrollStrategy?: FakeScrollStrategy;
  width?: string;
  height?: string;
  panelClass?: string;
}

class FakeOverlayRef {
  readonly overlayElement = { style: { pointerEvents: '' } };
  attachedPortal: ComponentPortal<ToastHost> | null = null;
  disposed = false;

  attach(portal: ComponentPortal<ToastHost>): void {
    // CDK OverlayRef.attach() clears the pane's inline pointer-events value.
    this.overlayElement.style.pointerEvents = '';
    this.attachedPortal = portal;
  }

  hasAttached(): boolean {
    return this.attachedPortal !== null && !this.disposed;
  }

  dispose(): void {
    this.disposed = true;
    this.attachedPortal = null;
  }
}

class FakeOverlay {
  readonly refs: FakeOverlayRef[] = [];
  readonly configs: FakeOverlayConfig[] = [];
  readonly scrollStrategy = new FakeScrollStrategy();
  readonly positionStrategy = new FakeGlobalPositionStrategy();
  readonly scrollStrategies = {
    noop: vi.fn(() => this.scrollStrategy),
  };

  position(): FakeOverlayPositionBuilder {
    return new FakeOverlayPositionBuilder(this.positionStrategy);
  }

  create(config: FakeOverlayConfig): FakeOverlayRef {
    const ref = new FakeOverlayRef();

    this.configs.push(config);
    this.refs.push(ref);

    return ref;
  }
}

describe('ToastService', () => {
  let injector: DestroyableInjector;
  let overlay: FakeOverlay;
  let service: ToastService;

  const readToasts = (): ToastViewModel[] => {
    let currentToasts: ToastViewModel[] = [];
    const subscription = service.toasts$.subscribe((toasts) => {
      currentToasts = toasts;
    });

    subscription.unsubscribe();

    return currentToasts;
  };

  beforeEach(() => {
    overlay = new FakeOverlay();
    injector = Injector.create({
      providers: [
        ToastService,
        {
          provide: Overlay,
          useValue: overlay,
        },
        {
          provide: NgZone,
          useValue: new FakeNgZone(),
        },
      ],
    });
    service = injector.get(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
    injector.destroy();
  });

  it('creates one full-viewport overlay for the first toast', () => {
    service.show({
      title: 'Title',
      message: 'Message',
      duration: 0,
    });

    expect(overlay.refs).toHaveLength(1);
    expect(overlay.refs[0].hasAttached()).toBe(true);
    expect(overlay.refs[0].attachedPortal?.component).toBe(ToastHost);
    expect(overlay.refs[0].overlayElement.style.pointerEvents).toBe('none');
    expect(overlay.configs).toEqual([
      {
        hasBackdrop: false,
        disposeOnNavigation: false,
        positionStrategy: overlay.positionStrategy,
        scrollStrategy: overlay.scrollStrategy,
        width: '100vw',
        height: '100vh',
        panelClass: 'app-toast-overlay-pane',
      },
    ]);
    expect(overlay.positionStrategy.topValue).toBe('0');
    expect(overlay.positionStrategy.leftValue).toBe('0');
    expect(overlay.scrollStrategies.noop).toHaveBeenCalledOnce();
  });

  it('reuses the same overlay for a second active toast', () => {
    service.show({
      title: 'First',
      message: 'Message',
      duration: 0,
    });
    const overlayRef = overlay.refs[0];

    service.show({
      title: 'Second',
      message: 'Message',
      duration: 0,
    });

    expect(overlay.refs).toHaveLength(1);
    expect(overlay.refs[0]).toBe(overlayRef);
    expect(readToasts()).toHaveLength(2);
  });

  it('disposes the overlay when the final toast closes', () => {
    const first = service.show({
      title: 'First',
      message: 'Message',
      duration: 0,
    });
    const second = service.show({
      title: 'Second',
      message: 'Message',
      duration: 0,
    });
    const overlayRef = overlay.refs[0];

    service.dismiss(first.id);

    expect(overlayRef.disposed).toBe(false);

    service.dismiss(second.id);

    expect(overlayRef.disposed).toBe(true);
    expect(readToasts()).toEqual([]);
  });

  it('emits an explicit dismiss result', async () => {
    const ref = service.show({
      title: 'Dismiss',
      message: 'Message',
      duration: 0,
    });
    const closed = ref.closedAsPromise();

    service.dismiss(ref.id, 'dismiss');

    await expect(closed).resolves.toBe('dismiss');
  });

  it('emits a timeout result', async () => {
    vi.useFakeTimers();
    const ref = service.show({
      title: 'Timeout',
      message: 'Message',
      duration: 25,
    });
    const closed = ref.closedAsPromise();

    vi.advanceTimersByTime(25);

    await expect(closed).resolves.toBe('timeout');
  });

  it('emits a clear result', async () => {
    const first = service.show({
      title: 'First',
      message: 'Message',
      duration: 0,
    });
    const second = service.show({
      title: 'Second',
      message: 'Message',
      duration: 0,
    });
    const firstClosed = first.closedAsPromise();
    const secondClosed = second.closedAsPromise();

    service.clear();

    await expect(firstClosed).resolves.toBe('clear');
    await expect(secondClosed).resolves.toBe('clear');
    expect(readToasts()).toEqual([]);
  });

  it('returns the existing ToastRef for duplicate toasts', () => {
    const first = service.show({
      variant: 'info',
      title: 'Duplicate',
      message: 'Message',
      duration: 0,
    });
    const second = service.show({
      variant: 'info',
      title: 'Duplicate',
      message: 'Message',
      duration: 0,
    });

    expect(second).toBe(first);
    expect(readToasts()).toHaveLength(1);
    expect(overlay.refs).toHaveLength(1);
  });

  it('creates another toast when dedupe is false', () => {
    const first = service.show({
      variant: 'info',
      title: 'Duplicate',
      message: 'Message',
      duration: 0,
    });
    const second = service.show({
      variant: 'info',
      title: 'Duplicate',
      message: 'Message',
      duration: 0,
      dedupe: false,
    });

    expect(second).not.toBe(first);
    expect(readToasts()).toHaveLength(2);
  });

  it('does not schedule automatic closure when duration is 0', () => {
    vi.useFakeTimers();
    const ref = service.show({
      title: 'Sticky',
      message: 'Message',
      duration: 0,
    });
    const closed = vi.fn();

    ref.afterClosed().subscribe(closed);
    vi.advanceTimersByTime(TOAST_DEFAULT_DURATION * 2);

    expect(closed).not.toHaveBeenCalled();

    service.dismiss(ref.id);

    expect(closed).toHaveBeenCalledWith('dismiss');
  });

  it('uses ng-icon defaults with null iconClass for built-in variants', () => {
    const expectedIcons: Record<ToastVariant, string> = {
      success: 'tablerCircleCheck',
      error: 'tablerAlertCircle',
      warning: 'tablerAlertTriangle',
      info: 'tablerInfoCircle',
      custom: 'tablerBell',
    };
    const variants: readonly ToastVariant[] = [
      'success',
      'error',
      'warning',
      'info',
      'custom',
    ];

    for (const variant of variants) {
      const ref = service.show({
        id: `variant-${variant}`,
        variant,
        title: 'Title',
        message: 'Message',
        duration: 0,
      });
      const toast = readToasts().find((item) => item.id === ref.id);

      expect(TOAST_VARIANT_DEFAULTS[variant].iconClass).toBeNull();
      expect(toast?.icon).toBe(expectedIcons[variant]);
      expect(toast?.iconClass).toBeNull();

      service.dismiss(ref.id);
    }
  });

  it('preserves a custom iconClass escape hatch', () => {
    service.show({
      title: 'Custom',
      message: 'Message',
      icon: 'tablerBell',
      iconClass: 'ki-duotone ki-notification',
      duration: 0,
    });

    expect(readToasts()[0]).toMatchObject({
      icon: 'tablerBell',
      iconClass: 'ki-duotone ki-notification',
    });
  });

  it('treats a blank custom iconClass as a request to use the ng-icon value', () => {
    service.show({
      title: 'Custom',
      message: 'Message',
      icon: 'tablerBell',
      iconClass: '   ',
      duration: 0,
    });

    expect(readToasts()[0]).toMatchObject({
      icon: 'tablerBell',
      iconClass: null,
    });
  });

  it('keeps the Arabic close label correctly encoded', () => {
    service.show({
      title: 'Title',
      message: 'Message',
      duration: 0,
    });

    expect(readToasts()[0].closeLabel).toBe('إغلاق التنبيه');
  });

  it('accepts all six toast positions', () => {
    const positions: readonly ToastPosition[] = [
      'top-end',
      'top-start',
      'top-center',
      'bottom-end',
      'bottom-start',
      'bottom-center',
    ];

    for (const position of positions) {
      const ref = service.show({
        title: 'Position',
        message: 'Message',
        position,
        duration: 0,
      });

      expect(readToasts()[0].position).toBe(position);

      service.dismiss(ref.id);
    }
  });
});
