import { HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { HttpErrorStateService } from './http-error-state.service';

/** Use for errors the form handles locally, such as field validation. */
export const SKIP_GLOBAL_ERROR_REPORTING = new HttpContextToken<boolean>(() => false);

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const errorState = inject(HttpErrorStateService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const message = getHttpErrorMessage(error);
        console.error('[HTTP]', request.method, error.url ?? request.urlWithParams, error);
        if (!request.context.get(SKIP_GLOBAL_ERROR_REPORTING)) {
          errorState.report({ message, status: error.status, url: error.url });
        }
      }
      // Callers still receive the original error and can show local form errors.
      return throwError(() => error);
    }),
  );
};

export function getHttpErrorMessage(error: HttpErrorResponse): string {
  if (error.status === 0) {
    if (isTimeout(error.error)) return 'انتهت مهلة الطلب. حاول مرة أخرى.';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return 'لا يوجد اتصال بالإنترنت. تحقق من الشبكة ثم حاول مرة أخرى.';
    }
    return 'تعذر الاتصال بالخادم. حاول مرة أخرى.';
  }

  const backendMessage = readBackendMessage(error.error);
  if (backendMessage) return backendMessage;

  switch (error.status) {
    case 400:
    case 422:
      return 'البيانات المدخلة غير صالحة. راجع الحقول وحاول مرة أخرى.';
    case 403:
      return 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';
    case 404:
      return 'تعذر العثور على المورد المطلوب.';
    case 408:
    case 504:
      return 'انتهت مهلة الطلب. حاول مرة أخرى.';
    default:
      return error.status >= 500
        ? 'حدث خطأ في الخادم. حاول مرة أخرى لاحقًا.'
        : 'تعذر إكمال الطلب. حاول مرة أخرى.';
  }
}

function isTimeout(value: unknown): boolean {
  return (
    (typeof ProgressEvent !== 'undefined' &&
      value instanceof ProgressEvent && value.type === 'timeout') ||
    (isRecord(value) && value['name'] === 'TimeoutError')
  );
}

function readBackendMessage(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text || text.startsWith('<')) return null;
    if (text.startsWith('{')) {
      try {
        return readBackendMessage(JSON.parse(text) as unknown);
      } catch {
        // An ordinary plain text message may start with a brace.
      }
    }
    return text;
  }

  if (!isRecord(value)) return null;
  for (const key of ['message', 'detail', 'title'] as const) {
    const message = value[key];
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  const nested = value['error'];
  return nested === value ? null : readBackendMessage(nested);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
