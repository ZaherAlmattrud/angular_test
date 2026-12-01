export type ToastVariant = 'success' | 'error' | 'warning' | 'info' | 'custom';

export type ToastPosition =
  | 'top-end'
  | 'top-start'
  | 'top-center'
  | 'bottom-end'
  | 'bottom-start'
  | 'bottom-center';

export type ToastResult = 'dismiss' | 'timeout' | 'clear';

export type ToastAriaLive = 'polite' | 'assertive';

export interface ToastConfig {
  id?: string;
  variant?: ToastVariant;
  title?: string;
  message?: string;
  icon?: string;
  iconClass?: string;
  duration?: number;
  dismissible?: boolean;
  showProgress?: boolean;
  position?: ToastPosition;
  closeLabel?: string;
  ariaLive?: ToastAriaLive;
  dedupe?: boolean;
}

export type ToastShortcutConfig = Omit<
  ToastConfig,
  'variant' | 'title' | 'message'
>;

export interface ToastViewModel {
  id: string;
  variant: ToastVariant;
  title: string;
  message: string;
  icon: string;
  iconClass: string | null;
  duration: number;
  dismissible: boolean;
  showProgress: boolean;
  position: ToastPosition;
  closeLabel: string;
  ariaLive: ToastAriaLive;
}

export interface ToastVariantDefaults {
  icon: string;
  iconClass: string | null;
  title: string;
  message: string;
}

export const TOAST_DEFAULT_DURATION = 5000;

export const TOAST_MAX_VISIBLE = 5;

export const TOAST_VARIANT_DEFAULTS: Record<
  ToastVariant,
  ToastVariantDefaults
> = {
  success: {
    icon: 'tablerCircleCheck',
    iconClass: null,
    title: 'تمت العملية بنجاح',
    message: 'تم تنفيذ العملية بنجاح.',
  },
  error: {
    icon: 'tablerAlertCircle',
    iconClass: null,
    title: 'تعذر تنفيذ العملية',
    message: 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.',
  },
  warning: {
    icon: 'tablerAlertTriangle',
    iconClass: null,
    title: 'تنبيه',
    message: 'يرجى مراجعة البيانات قبل المتابعة.',
  },
  info: {
    icon: 'tablerInfoCircle',
    iconClass: null,
    title: 'معلومة',
    message: 'تم تحديث البيانات.',
  },
  custom: {
    icon: 'tablerBell',
    iconClass: null,
    title: 'تنبيه',
    message: 'يرجى مراجعة التفاصيل.',
  },
};
