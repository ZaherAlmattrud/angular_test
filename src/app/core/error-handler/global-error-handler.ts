import { ErrorHandler, Injectable } from '@angular/core';

/** Logs unexpected Angular errors. HTTP failures remain in their request stream. */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error('[GlobalErrorHandler]', error);
  }
}
