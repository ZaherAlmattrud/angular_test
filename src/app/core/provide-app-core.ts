import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ErrorHandler, makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { GlobalErrorHandler } from './error-handler';
import { errorInterceptor } from './interceptors';
import { API_BASE_URL } from './services';

/** Call once in the root ApplicationConfig of a standalone Angular app. */
export function provideAppCore(apiBaseUrl: string): EnvironmentProviders {
  if (!apiBaseUrl.trim()) throw new Error('apiBaseUrl must not be empty');

  return makeEnvironmentProviders([
    provideHttpClient(withInterceptors([errorInterceptor])),
    { provide: API_BASE_URL, useValue: apiBaseUrl },
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
  ]);
}
