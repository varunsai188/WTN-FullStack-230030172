import { Injectable, signal } from '@angular/core';

/**
 * Strictly in-memory store for the short-lived RS256 access JWT.
 *
 * Security invariant:
 * - Access tokens are NEVER written to `localStorage`, `sessionStorage`, or cookies.
 * - Long-lived refresh tokens live exclusively in the backend-managed HttpOnly cookie
 *   (`ls_refresh_token`, scoped to `/api/v1/auth`).
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenService {
  private readonly tokenSignal = signal<string | null>(null);
  private readonly expiresAtMsSignal = signal<number | null>(null);

  readonly accessToken = this.tokenSignal.asReadonly();
  readonly expiresAtMs = this.expiresAtMsSignal.asReadonly();

  getToken(): string | null {
    return this.tokenSignal();
  }

  setToken(token: string, expiresInSeconds: number): void {
    this.tokenSignal.set(token);
    this.expiresAtMsSignal.set(Date.now() + Math.max(0, expiresInSeconds) * 1000);
  }

  clear(): void {
    this.tokenSignal.set(null);
    this.expiresAtMsSignal.set(null);
  }

  isExpired(skewSeconds = 0): boolean {
    const expiresAt = this.expiresAtMsSignal();
    if (!this.tokenSignal() || expiresAt === null) return true;
    return Date.now() + skewSeconds * 1000 >= expiresAt;
  }
}
