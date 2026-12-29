import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  catchError,
  finalize,
  firstValueFrom,
  map,
  Observable,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';
import { buildApiEndpoints } from '../config/api.config';
import {
  mapAuthUserToUser,
  mapUserProfileToUser,
  parseProblemDetail,
} from '../mappers/api.mappers';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UserProfileDto,
} from '../models/api.models';
import type { User, UserRole } from '../models/lms.models';
import { APP_RUNTIME_CONFIG } from './app-runtime.config';
import { AuthTokenService } from './auth-token.service';
import { LearnSphereStoreService } from './learnsphere-store.service';
import { SKIP_AUTH_INTERCEPTOR } from '../interceptors/auth.interceptor';

const DEMO_SESSION_KEY = 'learnsphere_demo_session_user_id';

export interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

/**
 * Dual-mode authentication service supporting:
 * 1. Offline demo mode (`useMockApi: true`): client-side session backed by `LearnSphereStoreService`.
 *    NOT cryptographically secure.
 * 2. Live API mode (`useMockApi: false`): RS256 access JWT held strictly in memory (`AuthTokenService`)
 *    and HttpOnly refresh cookie (`ls_refresh_token`) managed by `auth-service` via API Gateway.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly runtime = inject(APP_RUNTIME_CONFIG);
  private readonly tokenStore = inject(AuthTokenService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly router = inject(Router);

  private readonly demoUserId = signal<string | null>(
    this.runtime.useMockApi ? localStorage.getItem(DEMO_SESSION_KEY) ?? null : null
  );
  private readonly liveUser = signal<User | null>(null);
  private readonly initializedSignal = signal<boolean>(this.runtime.useMockApi);

  private initPromise: Promise<void> | null = null;
  private inFlightRefresh$: Observable<string> | null = null;

  readonly isMockMode = computed(() => this.runtime.useMockApi);
  readonly isInitialized = this.initializedSignal.asReadonly();

  readonly currentUser = computed<User | null>(() => {
    if (this.runtime.useMockApi) {
      const id = this.demoUserId();
      if (!id) return null;
      return this.store.getUserById(id) ?? null;
    }
    return this.liveUser();
  });

  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly currentRole = computed<UserRole | null>(() => this.currentUser()?.role ?? null);

  /**
   * Called via `provideAppInitializer` on bootstrap.
   * In live mode, performs a single silent refresh using the HttpOnly `ls_refresh_token` cookie.
   */
  initializeSession(): Promise<void> {
    if (this.runtime.useMockApi) {
      this.initializedSignal.set(true);
      return Promise.resolve();
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = firstValueFrom(
      this.refreshSession().pipe(
        map(() => undefined),
        catchError(() => {
          this.clearLiveSession();
          return of(undefined);
        }),
        finalize(() => {
          this.initializedSignal.set(true);
        })
      )
    );
    return this.initPromise;
  }

  /** Allows route guards to await startup authentication restoration before redirecting. */
  whenInitialized(): Promise<void> {
    if (this.initializedSignal()) {
      return Promise.resolve();
    }
    return this.initializeSession();
  }

  // ---------------------------------------------------------------------------
  // Live API Authentication (`useMockApi: false`)
  // ---------------------------------------------------------------------------

  loginLive(email: string, password: string): Observable<AuthResult> {
    const endpoints = buildApiEndpoints(this.runtime.apiBaseUrl);
    const body: LoginRequest = { email: email.trim().toLowerCase(), password };
    return this.http.post<AuthResponse>(endpoints.auth.login, body, { withCredentials: true }).pipe(
      map((res) => {
        const user = this.applyAuthResponse(res);
        return { success: true, user } satisfies AuthResult;
      }),
      catchError((err: unknown) => {
        const problem = parseProblemDetail(err);
        return of({ success: false, error: problem.detail } satisfies AuthResult);
      })
    );
  }

  /**
   * Public registration in live mode.
   * Intentionally sends no `role` field — backend enforces `STUDENT` server-side.
   */
  registerLive(payload: {
    name: string;
    email: string;
    password: string;
    headline?: string;
  }): Observable<AuthResult> {
    const endpoints = buildApiEndpoints(this.runtime.apiBaseUrl);
    const body: RegisterRequest = {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      headline: payload.headline?.trim() || undefined,
    };
    return this.http
      .post<AuthResponse>(endpoints.auth.register, body, { withCredentials: true })
      .pipe(
        map((res) => {
          const user = this.applyAuthResponse(res);
          return { success: true, user } satisfies AuthResult;
        }),
        catchError((err: unknown) => {
          const problem = parseProblemDetail(err);
          return of({ success: false, error: problem.detail } satisfies AuthResult);
        })
      );
  }

  /**
   * Single-flight token refresh backed by the HttpOnly `ls_refresh_token` cookie.
   * Concurrent callers share exactly one outbound `POST /api/v1/auth/refresh` request.
   */
  refreshSession(): Observable<string> {
    if (this.runtime.useMockApi) {
      return throwError(() => new Error('Token refresh is disabled in mock API mode.'));
    }
    if (this.inFlightRefresh$) {
      return this.inFlightRefresh$;
    }

    const endpoints = buildApiEndpoints(this.runtime.apiBaseUrl);
    const skipContext = new HttpContext().set(SKIP_AUTH_INTERCEPTOR, true);

    this.inFlightRefresh$ = this.http
      .post<AuthResponse>(endpoints.auth.refresh, {}, { withCredentials: true, context: skipContext })
      .pipe(
        tap((res) => this.applyAuthResponse(res)),
        map((res) => res.accessToken),
        catchError((err: unknown) => {
          this.clearLiveSession();
          return throwError(() => err);
        }),
        finalize(() => {
          this.inFlightRefresh$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    return this.inFlightRefresh$;
  }

  /** Loads the authenticated user's full profile from `GET /api/v1/users/me`. */
  loadCurrentUserProfile(): Observable<User> {
    const endpoints = buildApiEndpoints(this.runtime.apiBaseUrl);
    return this.http.get<UserProfileDto>(endpoints.users.me).pipe(
      map((dto) => mapUserProfileToUser(dto)),
      tap((user) => this.liveUser.set(user))
    );
  }

  logoutLive(redirect = true): Observable<void> {
    const endpoints = buildApiEndpoints(this.runtime.apiBaseUrl);
    return this.http
      .post<void>(endpoints.auth.logout, {}, { withCredentials: true })
      .pipe(
        catchError(() => of(undefined)),
        tap(() => {
          this.clearLiveSession();
          if (redirect) {
            this.router.navigateByUrl('/');
          }
        })
      );
  }

  clearLiveSession(): void {
    this.tokenStore.clear();
    this.liveUser.set(null);
  }

  // ---------------------------------------------------------------------------
  // Demo Mode API (preserved for offline mock UX & existing tests)
  // ---------------------------------------------------------------------------

  login(email: string, _password: string): AuthResult {
    if (!this.runtime.useMockApi) {
      return {
        success: false,
        error: 'Synchronous demo login is disabled in live API mode. Use loginLive().',
      };
    }

    const normalized = email.trim().toLowerCase();
    const matched = this.store.users().find((u) => u.email.toLowerCase() === normalized);

    if (!matched) {
      return {
        success: false,
        error:
          'No demo account matched that email. Use one of the quick-fill demo accounts below or register a new account.',
      };
    }
    if (matched.status === 'SUSPENDED') {
      return {
        success: false,
        error: 'This account is currently suspended. Contact platform administration.',
      };
    }

    this.setDemoSession(matched.id);
    return { success: true, user: matched };
  }

  /** Strictly disabled outside mock mode. */
  switchDemoRole(role: UserRole): void {
    if (!this.runtime.useMockApi) {
      return;
    }
    const target = this.store.users().find((u) => u.role === role && u.status === 'ACTIVE');
    if (target) {
      this.setDemoSession(target.id);
      this.navigateToDashboard(role);
    }
  }

  register(payload: {
    name: string;
    email: string;
    role: 'STUDENT' | 'INSTRUCTOR';
    headline?: string;
  }): AuthResult {
    if (!this.runtime.useMockApi) {
      return {
        success: false,
        error:
          'Synchronous demo registration is disabled in live API mode. Use registerLive() (STUDENT only).',
      };
    }

    const exists = this.store
      .users()
      .some((u) => u.email.toLowerCase() === payload.email.trim().toLowerCase());
    if (exists) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    const colorPalette = ['#3730a3', '#2563eb', '#6d28d9', '#0d9488', '#1e1b4b'];
    const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    const dummyAdmin = this.store.users().find((u) => u.role === 'ADMIN') ?? this.store.users()[0];

    this.store.addUser(dummyAdmin, {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      role: payload.role,
      status: 'ACTIVE',
      headline:
        payload.headline?.trim() ||
        (payload.role === 'INSTRUCTOR' ? 'Course Instructor' : 'Lifelong Learner'),
      bio: 'New member of the LearnSphere learning community.',
      avatarColor: color,
      location: 'Global',
      verified: payload.role === 'STUDENT',
      rating: payload.role === 'INSTRUCTOR' ? 0 : undefined,
      totalStudents: payload.role === 'INSTRUCTOR' ? 0 : undefined,
      specializations: payload.role === 'INSTRUCTOR' ? ['Technology'] : undefined,
    });

    const created = this.store
      .users()
      .find((u) => u.email.toLowerCase() === payload.email.trim().toLowerCase());

    if (created) {
      this.setDemoSession(created.id);
      return { success: true, user: created };
    }
    return { success: false, error: 'Could not create demo account.' };
  }

  logout(redirect = true): void {
    if (this.runtime.useMockApi) {
      this.demoUserId.set(null);
      localStorage.removeItem(DEMO_SESSION_KEY);
      if (redirect) {
        this.router.navigateByUrl('/');
      }
      return;
    }

    // Clear in-memory state immediately and notify auth-service to revoke cookie.
    this.clearLiveSession();
    this.logoutLive(redirect).subscribe();
  }

  getDashboardHome(role?: UserRole | null): string {
    switch (role ?? this.currentRole()) {
      case 'STUDENT':
        return '/student/overview';
      case 'INSTRUCTOR':
        return '/instructor/overview';
      case 'ADMIN':
        return '/admin/overview';
      default:
        return '/login';
    }
  }

  navigateToDashboard(role?: UserRole | null): void {
    this.router.navigateByUrl(this.getDashboardHome(role));
  }

  private applyAuthResponse(res: AuthResponse): User {
    // Store access JWT strictly in memory — never localStorage/sessionStorage.
    this.tokenStore.setToken(res.accessToken, res.expiresInSeconds);
    const existing = this.liveUser();
    const mapped = mapAuthUserToUser(
      res.user,
      existing && existing.id === res.user.id ? existing : undefined
    );
    this.liveUser.set(mapped);
    return mapped;
  }

  private setDemoSession(userId: string): void {
    this.demoUserId.set(userId);
    localStorage.setItem(DEMO_SESSION_KEY, userId);
  }
}
