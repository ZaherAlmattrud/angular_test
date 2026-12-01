import { InjectionToken } from '@angular/core';

/**
 * Base URL used for relative backend API endpoints.
 *
 * Each independently bootstrapped application must provide a value.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');
