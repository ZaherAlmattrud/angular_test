import { inject, Injectable, Injector, NgZone, OnDestroy } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { BehaviorSubject } from 'rxjs';
import { take } from 'rxjs/operators';
import { TOAST_HOST_CONTEXT, ToastHostContext } from './toast-host-context';
import { ToastHost } from './toast-host';
import { ToastRef } from './toast-ref';
import {
  TOAST_DEFAULT_DURATION,
  TOAST_MAX_VISIBLE,
  TOAST_VARIANT_DEFAULTS,
  ToastConfig,
  ToastResult,
  ToastShortcutConfig,
  ToastViewModel,
} from './toast.types';

interface ActiveToast {
  readonly viewModel: ToastViewModel;
  readonly ref: ToastRef;
  timeoutId?: ReturnType<typeof setTimeout>;
}

let nextToastId = 0;

@Injectable({ providedIn: 'root' })
export class ToastService implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private readonly toastSubject = new BehaviorSubject<ToastViewModel[]>([]);
  private readonly activeToasts = new Map<string, ActiveToast>();

  private overlayRef: OverlayRef | null = null;

  readonly toasts$ = this.toastSubject.asObservable();

  show(config: ToastConfig): ToastRef {
    const viewModel = this.createViewModel(config);
    const existingToast = this.activeToasts.get(viewModel.id);

    existingToast?.ref.close('dismiss');

    if (config.dedupe !== false) {
      const duplicate = this.findDuplicate(viewModel);

      if (duplicate) {
        this.ensureToastHost();
        return duplicate.ref;
      }
    }

    const ref = new ToastRef(viewModel.id);
    const activeToast: ActiveToast = { viewModel, ref };

    this.activeToasts.set(viewModel.id, activeToast);
    ref
      .afterClosed()
      .pipe(take(1))
      .subscribe(() => this.removeToast(viewModel.id));

    this.ensureToastHost();
    this.scheduleAutoClose(activeToast);
    this.limitVisibleToasts();
    this.emitToasts();

    return ref;
  }

  success(
    message: string,
    title = TOAST_VARIANT_DEFAULTS.success.title,
    config: ToastShortcutConfig = {},
  ): ToastRef {
    return this.show({ ...config, variant: 'success', title, message });
  }

  error(
    message: string,
    title = TOAST_VARIANT_DEFAULTS.error.title,
    config: ToastShortcutConfig = {},
  ): ToastRef {
    return this.show({ ...config, variant: 'error', title, message });
  }

  warning(
    message: string,
    title = TOAST_VARIANT_DEFAULTS.warning.title,
    config: ToastShortcutConfig = {},
  ): ToastRef {
    return this.show({ ...config, variant: 'warning', title, message });
  }

  info(
    message: string,
    title = TOAST_VARIANT_DEFAULTS.info.title,
    config: ToastShortcutConfig = {},
  ): ToastRef {
    return this.show({ ...config, variant: 'info', title, message });
  }

  dismiss(id: string, result: ToastResult = 'dismiss'): void {
    this.activeToasts.get(id)?.ref.close(result);
  }

  clear(): void {
    Array.from(this.activeToasts.values()).forEach((toast) =>
      toast.ref.close('clear'),
    );
  }

  ngOnDestroy(): void {
    Array.from(this.activeToasts.values()).forEach((toast) => {
      if (toast.timeoutId) {
        clearTimeout(toast.timeoutId);
      }

      toast.ref.close('clear');
    });

    this.activeToasts.clear();
    this.disposeToastHost();
    this.toastSubject.complete();
  }

  private ensureToastHost(): void {
    if (this.overlayRef?.hasAttached()) {
      return;
    }

    this.disposeToastHost();

    const hostContext: ToastHostContext = {
      toasts$: this.toasts$,
      dismiss: (id: string) => this.dismiss(id),
    };

    const hostInjector = Injector.create({
      parent: this.injector,
      providers: [
        {
          provide: TOAST_HOST_CONTEXT,
          useValue: hostContext,
        },
      ],
    });

    const positionStrategy = this.overlay
      .position()
      .global()
      .top('0')
      .left('0');

    const overlayRef = this.overlay.create({
      hasBackdrop: false,
      // Keep operation feedback visible when a successful action navigates to another route.
      disposeOnNavigation: false,
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.noop(),
      width: '100vw',
      height: '100vh',
      panelClass: 'app-toast-overlay-pane',
    });

    overlayRef.attach(new ComponentPortal(ToastHost, null, hostInjector));
    // CDK resets the pane's pointer events during attach; restore pass-through after it.
    overlayRef.overlayElement.style.pointerEvents = 'none';
    this.overlayRef = overlayRef;
  }

  private disposeToastHost(): void {
    this.overlayRef?.dispose();
    this.overlayRef = null;
  }

  private createViewModel(config: ToastConfig): ToastViewModel {
    const variant = config.variant ?? 'info';
    const defaults = TOAST_VARIANT_DEFAULTS[variant];
    const duration = this.normalizeDuration(config.duration);
    const ariaLive =
      config.ariaLive ?? (variant === 'error' ? 'assertive' : 'polite');

    const id = this.normalizeText(config.id);
    const title = this.normalizeText(config.title);
    const message = this.normalizeText(config.message);
    const icon = this.normalizeText(config.icon);
    const closeLabel = this.normalizeText(config.closeLabel);

    return {
      id: id ?? `app-toast-${Date.now()}-${nextToastId++}`,
      variant,
      title: title ?? defaults.title,
      message: message ?? defaults.message,
      icon: icon ?? defaults.icon,
      iconClass:
        config.iconClass === undefined
          ? defaults.iconClass
          : this.normalizeText(config.iconClass),
      duration,
      dismissible: config.dismissible ?? true,
      showProgress: config.showProgress ?? duration > 0,
      position: config.position ?? 'top-end',
      closeLabel: closeLabel ?? 'إغلاق التنبيه',
      ariaLive,
    };
  }

  private normalizeText(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }

    const normalizedValue = value.trim();

    return normalizedValue.length > 0 ? normalizedValue : null;
  }

  private normalizeDuration(duration: number | undefined): number {
    if (duration === undefined) {
      return TOAST_DEFAULT_DURATION;
    }

    if (!Number.isFinite(duration) || duration < 0) {
      return TOAST_DEFAULT_DURATION;
    }

    return duration;
  }

  private findDuplicate(viewModel: ToastViewModel): ActiveToast | null {
    return (
      Array.from(this.activeToasts.values()).find(
        (toast) =>
          toast.viewModel.variant === viewModel.variant &&
          toast.viewModel.title === viewModel.title &&
          toast.viewModel.message === viewModel.message,
      ) ?? null
    );
  }

  private scheduleAutoClose(activeToast: ActiveToast): void {
    if (activeToast.viewModel.duration <= 0) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      activeToast.timeoutId = setTimeout(() => {
        this.zone.run(() => activeToast.ref.close('timeout'));
      }, activeToast.viewModel.duration);
    });
  }

  private limitVisibleToasts(): void {
    while (this.activeToasts.size > TOAST_MAX_VISIBLE) {
      const oldestToast = this.activeToasts.values().next().value;

      if (!oldestToast) {
        return;
      }

      oldestToast.ref.close('clear');
    }
  }

  private removeToast(id: string): void {
    const activeToast = this.activeToasts.get(id);

    if (!activeToast) {
      return;
    }

    if (activeToast.timeoutId) {
      clearTimeout(activeToast.timeoutId);
    }

    this.activeToasts.delete(id);
    this.emitToasts();

    if (this.activeToasts.size === 0) {
      this.disposeToastHost();
    }
  }

  private emitToasts(): void {
    this.toastSubject.next(
      Array.from(this.activeToasts.values())
        .map((toast) => toast.viewModel)
        .reverse(),
    );
  }
}
