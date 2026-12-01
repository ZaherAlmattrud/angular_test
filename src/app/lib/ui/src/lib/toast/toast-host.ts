import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerAlertCircle,
  tablerAlertTriangle,
  tablerBell,
  tablerCircleCheck,
  tablerInfoCircle,
  tablerX,
} from '@ng-icons/tabler-icons';
import { TOAST_HOST_CONTEXT } from './toast-host-context';
import { ToastPosition, ToastViewModel } from './toast.types';

@Component({
  selector: 'moe-toast-host',
  standalone: true,
  imports: [AsyncPipe, NgIcon],
  providers: [
    provideIcons({
      tablerAlertCircle,
      tablerAlertTriangle,
      tablerBell,
      tablerCircleCheck,
      tablerInfoCircle,
      tablerX,
    }),
  ],
  templateUrl: './toast-host.html',
  styleUrl: './toast-host.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHost {
  private readonly hostContext = inject(TOAST_HOST_CONTEXT);

  protected readonly toasts$ = this.hostContext.toasts$;

  protected readonly positions: readonly ToastPosition[] = [
    'top-end',
    'top-start',
    'top-center',
    'bottom-end',
    'bottom-start',
    'bottom-center',
  ];

  dismiss(toast: ToastViewModel): void {
    this.hostContext.dismiss(toast.id);
  }

  toastsForPosition(
    toasts: ToastViewModel[],
    position: ToastPosition,
  ): ToastViewModel[] {
    return toasts.filter((toast) => toast.position === position);
  }
}
