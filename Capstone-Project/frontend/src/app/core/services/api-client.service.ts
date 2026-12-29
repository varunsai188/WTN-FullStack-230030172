import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { buildApiEndpoints } from '../config/api.config';
import type { PageResponse } from '../models/api.models';
import { APP_RUNTIME_CONFIG } from './app-runtime.config';

export interface ApiRequestOptions {
  params?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  withCredentials?: boolean;
  context?: HttpContext;
}

/**
 * Thin HTTP client wrapper targeting the Spring Cloud API Gateway.
 * Authentication headers, HttpOnly cookie credentials, correlation IDs, and
 * single-flight 401 token refresh are handled by functional HTTP interceptors —
 * no tokens are ever read from `localStorage` or `sessionStorage`.
 */
@Injectable({ providedIn: 'root' })
export class ApiClientService {
  private readonly http = inject(HttpClient);
  private readonly runtime = inject(APP_RUNTIME_CONFIG);

  get isMockMode(): boolean {
    return this.runtime.useMockApi;
  }

  get baseUrl(): string {
    return this.runtime.apiBaseUrl;
  }

  get endpoints() {
    return buildApiEndpoints(this.runtime.apiBaseUrl);
  }

  get<T>(url: string, options?: ApiRequestOptions): Observable<T> {
    return this.http.get<T>(url, this.buildOptions(options));
  }

  getPage<T>(url: string, options?: ApiRequestOptions): Observable<PageResponse<T>> {
    return this.http.get<PageResponse<T>>(url, this.buildOptions(options));
  }

  getBlob(url: string, options?: ApiRequestOptions): Observable<Blob> {
    return this.http.get(url, {
      headers: this.buildHeaders(options?.headers),
      params: this.buildParams(options?.params),
      withCredentials: options?.withCredentials,
      context: options?.context,
      responseType: 'blob',
    });
  }

  post<T>(url: string, body: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.http.post<T>(url, body, this.buildOptions(options));
  }

  put<T>(url: string, body: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.http.put<T>(url, body, this.buildOptions(options));
  }

  patch<T>(url: string, body: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.http.patch<T>(url, body, this.buildOptions(options));
  }

  delete<T>(url: string, options?: ApiRequestOptions): Observable<T> {
    return this.http.delete<T>(url, this.buildOptions(options));
  }

  private buildOptions(options?: ApiRequestOptions) {
    return {
      headers: this.buildHeaders(options?.headers),
      params: this.buildParams(options?.params),
      withCredentials: options?.withCredentials,
      context: options?.context,
    };
  }

  private buildHeaders(extra?: Record<string, string>): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        headers = headers.set(key, value);
      }
    }
    return headers;
  }

  private buildParams(params?: Record<string, string | number | boolean | null | undefined>): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined) {
        httpParams = httpParams.set(key, String(value));
      }
    }
    return httpParams;
  }
}
