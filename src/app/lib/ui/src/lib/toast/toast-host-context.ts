import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { ToastViewModel } from './toast.types';

export interface ToastHostContext {
  readonly toasts$: Observable<ToastViewModel[]>;
  readonly dismiss: (id: string) => void;
}

export const TOAST_HOST_CONTEXT = new InjectionToken<ToastHostContext>(
  'TOAST_HOST_CONTEXT',
);
