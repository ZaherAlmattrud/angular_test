import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api-base-url.token';
import type { ApiDeleteOptions, ApiRequestOptions } from './api-client.types';

/**
 * Thin wrapper around Angular HttpClient for backend API calls.
 *
 * Pass relative endpoints such as `categories` or `categories/123`
 * to use the configured `API_BASE_URL`.
 * Absolute `http://` and `https://` URLs are kept as-is.
 *
 * Request argument shapes:
 *
 * - GET: `get(endpoint, options?)`
 * - POST: `post(endpoint, body, options?)`
 * - PUT: `put(endpoint, body, options?)`
 * - PATCH: `patch(endpoint, body, options?)`
 * - DELETE: `delete(endpoint, options?)`
 *
 * @example
 * ```ts
 * // GET: no request body
 * this.api.get<ResponseType>('categories', options);
 *
 * // POST: body is a separate argument
 * this.api.post<ResponseType, BodyType>(
 *   'categories',
 *   dto,
 *   options,
 * );
 *
 * // PUT: body is a separate argument
 * this.api.put<ResponseType, BodyType>(
 *   'categories/123',
 *   dto,
 *   options,
 * );
 *
 * // PATCH: body is a separate argument
 * this.api.patch<ResponseType, BodyType>(
 *   'categories/123',
 *   dto,
 *   options,
 * );
 *
 * // DELETE: an optional body belongs inside the options object
 * this.api.delete<ResponseType, BodyType>(
 *   'categories/123',
 *   {
 *     body: dto,
 *     timeout: 5_000,
 *   },
 * );
 * ```
 */
@Injectable({providedIn: 'root'})
export class ApiClientService {

  private readonly http = inject(HttpClient);
  private readonly baseUrl = this.normalizeBaseUrl(inject(API_BASE_URL));
  /**
   * Sends a GET request and emits the deserialized response body.
   *
   * Use this method for standard list, search, and detail requests. Query
   * parameters, headers, credentials, timeout, and other request settings belong
   * in `options`.
   *
   * @typeParam TResponse - Expected response-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param options - Optional request configuration.
   * @returns An Observable that emits the response body as `TResponse`.
   *
   * @example
   * ```ts
   * this.api.get<ApiResponse<JobCategoryDto[]>>('categories', {
   *   params: {
   *     page: 1,
   *     search: 'engineer',
   *   },
   *   timeout: 5_000,
   * });
   * ```
   */
  get<TResponse>(
    endpoint: string,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.get<TResponse>(this.buildUrl(endpoint), options);
  }

  /**
   * Sends a POST request and emits the deserialized response body.
   *
   * Use this method to create a resource or invoke an action endpoint. The request
   * body is passed separately from request options.
   *
   * @typeParam TResponse - Expected response-body type.
   * @typeParam TBody - Request-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param body - Data sent as the request body.
   * @param options - Optional request configuration.
   * @returns An Observable that emits the response body as `TResponse`.
   *
   * @example
   * ```ts
   * this.api.post<ApiResponse<JobCategoryDto>, CreateJobCategoryRequest>(
   *   'categories',
   *   request,
   *   {
   *     timeout: 5_000,
   *   },
   * );
   * ```
   */
  post<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.post<TResponse>(this.buildUrl(endpoint), body, options);
  }

  /**
   * Sends a PUT request and emits the deserialized response body.
   *
   * Use this method when the endpoint expects a complete resource replacement or
   * full update payload.
   *
   * @typeParam TResponse - Expected response-body type.
   * @typeParam TBody - Request-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param body - Complete replacement or update payload.
   * @param options - Optional request configuration.
   * @returns An Observable that emits the response body as `TResponse`.
   *
   * @example
   * ```ts
   * this.api.put<ApiResponse<JobCategoryDto>, UpdateJobCategoryRequest>(
   *   `categories/${encodeURIComponent(id)}`,
   *   request,
   * );
   * ```
   */
  put<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.put<TResponse>(this.buildUrl(endpoint), body, options);
  }

  /**
   * Sends a PATCH request and emits the deserialized response body.
   *
   * Use this method when the endpoint accepts a partial update payload.
   *
   * @typeParam TResponse - Expected response-body type.
   * @typeParam TBody - Request-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param body - Partial update payload.
   * @param options - Optional request configuration.
   * @returns An Observable that emits the response body as `TResponse`.
   *
   * @example
   * ```ts
   * this.api.patch<
   *   ApiResponse<JobCategoryDto>,
   *   Partial<UpdateJobCategoryRequest>
   * >(
   *   `categories/${encodeURIComponent(id)}`,
   *   { name: 'Updated name' },
   * );
   * ```
   */
  patch<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.patch<TResponse>(this.buildUrl(endpoint), body, options);
  }

  /**
   * Sends a DELETE request and emits the deserialized response body.
   *
   * Unlike POST, PUT, and PATCH, DELETE does not receive a separate body argument.
   * If the endpoint requires a payload, provide it through `options.body`.
   *
   * @typeParam TResponse - Expected response-body type.
   * @typeParam TBody - Optional DELETE request-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param options - Optional request configuration, including an optional body.
   * @returns An Observable that emits the response body as `TResponse`.
   *
   * @example Delete without a body
   * ```ts
   * this.api.delete<ApiResponse<void>>(
   *   `categories/${encodeURIComponent(id)}`,
   * );
   * ```
   *
   * @example Delete with a body
   * ```ts
   * this.api.delete<ApiResponse<void>, DeleteJobCategoryDto>(
   *   `categories/${encodeURIComponent(id)}`,
   *   {
   *     body: dto,
   *     timeout: 5_000,
   *   },
   * );
   * ```
   */
  delete<TResponse, TBody = unknown>(
    endpoint: string,
    options?: ApiDeleteOptions<TBody>,
  ): Observable<TResponse> {
    return this.http.delete<TResponse>(this.buildUrl(endpoint), options);
  }

  /**
   * Sends a GET request and emits the complete HTTP response.
   *
   * Use this method when the caller needs response metadata such as the status
   * code or headers. For body-only responses, use {@link get}.
   *
   * @typeParam TResponse - Expected response-body type.
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param options - Optional request configuration.
   * @returns An Observable that emits `HttpResponse<TResponse>`.
   *
   * @example
   * ```ts
   * this.api
   *   .getResponse<ApiResponse<JobCategoryDto[]>>('categories')
   *   .subscribe(response => {
   *     console.log(response.status);
   *     console.log(response.headers);
   *     console.log(response.body);
   *   });
   * ```
   */
  getResponse<TResponse>(
    endpoint: string,
    options?: ApiRequestOptions,
  ): Observable<HttpResponse<TResponse>> {
    return this.http.get<TResponse>(this.buildUrl(endpoint), {
      ...options,
      observe: 'response',
    });
  }

  /**
   * Downloads binary content using GET and emits the complete HTTP response.
   *
   * The response body is a `Blob`. The complete response is returned so callers
   * can inspect headers such as `Content-Disposition` to determine the filename.
   *
   * @param endpoint - Relative API endpoint or an absolute HTTP(S) URL.
   * @param options - Optional request configuration.
   * @returns An Observable that emits `HttpResponse<Blob>`.
   *
   * @example
   * ```ts
   * this.api.download('reports/job-categories', {
   *   params: { format: 'xlsx' },
   *   timeout: 30_000,
   * });
   * ```
   */
  download(
    endpoint: string,
    options?: ApiRequestOptions,
  ): Observable<HttpResponse<Blob>> {
    return this.http.get(this.buildUrl(endpoint), {
      ...options,
      observe: 'response',
      responseType: 'blob',
    });
  }

  /**
   * Resolves an endpoint into its final request URL.
   *
   * Absolute HTTP(S) URLs are returned unchanged. Relative endpoints are joined
   * to the normalized API base URL with exactly one separating slash.
   *
   * @param endpoint - Relative API endpoint or absolute HTTP(S) URL.
   * @returns The final URL used by `HttpClient`.
   */
  private buildUrl(endpoint: string): string {
    if (/^https?:\/\//i.test(endpoint)) {
      return endpoint;
    }

    return `${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`;
  }

  /**
   * Removes trailing slashes from the configured API base URL.
   *
   * @param baseUrl - Configured API base URL.
   * @returns The base URL without trailing slashes.
   */
  private normalizeBaseUrl(baseUrl: string): string {
    return baseUrl.replace(/\/+$/, '');
  }
}
