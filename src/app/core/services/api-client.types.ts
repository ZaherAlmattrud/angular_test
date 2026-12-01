import type { HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';

type HttpHeaderValue = string | string[];
type HttpParamValue = string | number | boolean | readonly (string | number | boolean)[];

/**
 * Common HTTP request options accepted by ApiClientService.
 *
 * These map directly to Angular HttpClient options and are forwarded unchanged.
 * `observe` and `responseType` are intentionally not included here because they
 * change the Observable return type. Use `getResponse()` or `download()` when
 * those response shapes are needed.
 */
export interface ApiRequestOptions {
  headers?: HttpHeaders | Record<string, HttpHeaderValue>;
  context?: HttpContext;
  params?: HttpParams | Record<string, HttpParamValue>;
  reportProgress?: boolean;
  withCredentials?: boolean;
  credentials?: RequestCredentials;
  keepalive?: boolean;
  priority?: RequestPriority;
  cache?: RequestCache;
  mode?: RequestMode;
  redirect?: RequestRedirect;
  referrer?: string;
  integrity?: string;
  referrerPolicy?: ReferrerPolicy;
  transferCache?: boolean | { includeHeaders?: string[] };
  timeout?: number;
}

/**
 * Options for DELETE requests.
 *
 * Some APIs accept a request body with DELETE. Use the generic body type when
 * the backend expects a specific payload shape.
 */
export interface ApiDeleteOptions<TBody = unknown> extends ApiRequestOptions {
  body?: TBody;
}
