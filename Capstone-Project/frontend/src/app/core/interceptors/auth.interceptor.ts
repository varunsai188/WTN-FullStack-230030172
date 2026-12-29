import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import {
  COOKIE_AUTH_PATHS,
  isApiBaseUrl,
  matchesApiPathSuffix,
  PUBLIC_AUTH_PATHS,
} from '../config/api.config';
import { APP_RUNTIME_CONFIG } from '../services/app-runtime.config';
import { AuthService } from '../services/auth.service';
import { AuthTokenService } from '../services/auth-token.service';

/** Set on internal auth refresh requests so the interceptor never recurses. */
export const SKIP_AUTH_INTERCEPTOR = new HttpContextToken<boolean>(() => false);

/** Set on a replayed request after a token refresh to guarantee at most one retry. */
export const AUTH_RETRY_ATTEMPTED = new HttpContextToken<boolean>(() => false);

/**
 * Functional HTTP interceptor enforcing LearnSphere's browser auth model:
 * - Never reads tokens from `localStorage` or `sessionStorage`.
 * - Sends `withCredentials: true` on HttpOnly refresh-cookie auth endpoints.
 * - Injects `Authorization: Bearer <token>` from `AuthTokenService` (in-memory only).
 * - Performs single-flight 401 refresh-and-retry via `AuthService.refreshSession()`.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const runtime = inject(APP_RUNTIME_CONFIG);
  const tokenStore = inject(AuthTokenService);
  const injector = inject(Injector);

  if (req.context.get(SKIP_AUTH_INTERCEPTOR) || !isApiBaseUrl(req.url, runtime.apiBaseUrl)) {
    return next(req);
  }

  const isCookieAuth = matchesApiPathSuffix(req.url, COOKIE_AUTH_PATHS, runtime.apiBaseUrl);
  const isPublicAuth = matchesApiPathSuffix(req.url, PUBLIC_AUTH_PATHS, runtime.apiBaseUrl);
  const existingToken = isPublicAuth ? null : tokenStore.getToken();

  let request = req;
  if (isCookieAuth && !request.withCredentials) {
    request = request.clone({ withCredentials: true });
  }
  if (existingToken && !request.headers.has('Authorization')) {
    request = request.clone({
      setHeaders: { Authorization: `Bearer ${existingToken}` },
    });
  }

  const sentWithBearer = request.headers.has('Authorization');

  return next(request).pipe(
    catchError((error: unknown) => {
      const shouldAttemptRefresh =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isPublicAuth &&
        sentWithBearer &&
        !request.context.get(AUTH_RETRY_ATTEMPTED);

      if (!shouldAttemptRefresh) {
        return throwError(() => error);
      }

      // Resolve AuthService lazily to avoid circular DI with HttpClient.
      const auth = injector.get(AuthService);
      return auth.refreshSession().pipe(
        switchMap((newAccessToken) => {
          const retried = req.clone({
            context: req.context.set(AUTH_RETRY_ATTEMPTED, true),
            setHeaders: { Authorization: `Bearer ${newAccessToken}` },
          });
          return next(isCookieAuth ? retried.clone({ withCredentials: true }) : retried);
        }),
        catchError((refreshError: unknown) => {
          auth.clearLiveSession();
          return throwError(() => refreshError);
        })
      );
    })
  );
};
