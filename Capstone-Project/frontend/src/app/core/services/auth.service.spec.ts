import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { isCapabilityAvailable } from '../config/api.config';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { correlationIdInterceptor } from '../interceptors/correlation-id.interceptor';
import { AuthResponse } from '../models/api.models';
import { APP_RUNTIME_CONFIG } from './app-runtime.config';
import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';

const API_BASE = 'http://localhost:8080/api/v1';

describe('AuthService (live API mode)', () => {
  let auth: AuthService;
  let tokenStore: AuthTokenService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_RUNTIME_CONFIG,
          useValue: { useMockApi: false, apiBaseUrl: API_BASE },
        },
        provideHttpClient(withInterceptors([correlationIdInterceptor, authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    auth = TestBed.inject(AuthService);
    tokenStore = TestBed.inject(AuthTokenService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('stores access JWT in memory only and never writes to Web Storage', async () => {
    const loginPromise = firstValueFrom(auth.loginLive('Student@LearnSphere.edu', 'Pass1234'));

    const req = httpMock.expectOne(`${API_BASE}/auth/login`);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ email: 'student@learnsphere.edu', password: 'Pass1234' });

    const payload: AuthResponse = {
      accessToken: 'memory-only-token',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'u-1', email: 'student@learnsphere.edu', role: 'STUDENT', status: 'ACTIVE' },
    };
    req.flush(payload);

    const result = await loginPromise;
    expect(result.success).toBe(true);
    expect(result.user?.role).toBe('STUDENT');
    expect(tokenStore.getToken()).toBe('memory-only-token');
    expect(tokenStore.isExpired()).toBe(false);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('registerLive omits role so public registration always creates STUDENT accounts', async () => {
    const regPromise = firstValueFrom(
      auth.registerLive({
        name: 'Priya Nair',
        email: 'priya@learnsphere.edu',
        password: 'StrongPassword1',
        headline: 'Aspiring Engineer',
      })
    );

    const req = httpMock.expectOne(`${API_BASE}/auth/register`);
    expect(req.request.withCredentials).toBe(true);
    expect('role' in req.request.body).toBe(false);

    req.flush({
      accessToken: 'reg-jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'u-2', email: 'priya@learnsphere.edu', role: 'STUDENT', status: 'ACTIVE' },
    });

    const result = await regPromise;
    expect(result.success).toBe(true);
    expect(auth.currentRole()).toBe('STUDENT');
  });

  it('initializeSession silently refreshes on startup and handles anonymous failure gracefully', async () => {
    expect(auth.isInitialized()).toBe(false);
    const initPromise = auth.initializeSession();

    const req = httpMock.expectOne(`${API_BASE}/auth/refresh`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    await initPromise;
    expect(auth.isInitialized()).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
    expect(tokenStore.getToken()).toBeNull();
  });

  it('shares a single outbound /auth/refresh across concurrent refreshSession callers', async () => {
    const p1 = firstValueFrom(auth.refreshSession());
    const p2 = firstValueFrom(auth.refreshSession());

    const req = httpMock.expectOne(`${API_BASE}/auth/refresh`);
    req.flush({
      accessToken: 'rotated-token',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'u-3', email: 'ins@learnsphere.edu', role: 'INSTRUCTOR', status: 'ACTIVE' },
    });

    const [t1, t2] = await Promise.all([p1, p2]);
    expect(t1).toBe('rotated-token');
    expect(t2).toBe('rotated-token');
    expect(auth.currentRole()).toBe('INSTRUCTOR');
  });

  it('logoutLive sends credentials and clears in-memory session', async () => {
    tokenStore.setToken('active-jwt', 900);
    const logoutPromise = firstValueFrom(auth.logoutLive(false));

    const req = httpMock.expectOne(`${API_BASE}/auth/logout`);
    expect(req.request.withCredentials).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });

    await logoutPromise;
    expect(tokenStore.getToken()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('blocks demo-only methods and gates unimplemented capabilities in live mode', () => {
    expect(auth.login('aarav.mehta@learnsphere.edu', 'DemoPassword123').success).toBe(false);
    expect(
      auth.register({ name: 'Test', email: 'test@learnsphere.edu', role: 'INSTRUCTOR' }).success
    ).toBe(false);

    auth.switchDemoRole('ADMIN');
    expect(auth.currentUser()).toBeNull();

    expect(isCapabilityAvailable('forgotPassword', false)).toBe(false);
    expect(isCapabilityAvailable('publicInstructorDirectory', false)).toBe(false);
    expect(isCapabilityAvailable('adminRolePromotion', false)).toBe(false);
    expect(isCapabilityAvailable('adminSettingsAndLogs', false)).toBe(false);
    expect(isCapabilityAvailable('fileUploads', false)).toBe(false);

    expect(isCapabilityAvailable('forgotPassword', true)).toBe(true);
    expect(isCapabilityAvailable('fileUploads', true)).toBe(true);
  });
});

describe('AuthService (demo mode separation)', () => {
  it('retains offline demo login and role switching when useMockApi is true', async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_RUNTIME_CONFIG,
          useValue: { useMockApi: true, apiBaseUrl: API_BASE },
        },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await auth.initializeSession();
    expect(auth.isInitialized()).toBe(true);
    expect(auth.isMockMode()).toBe(true);

    const res = auth.login('aarav.mehta@learnsphere.edu', 'DemoPassword123');
    expect(res.success).toBe(true);
    expect(auth.currentRole()).toBe('STUDENT');

    auth.switchDemoRole('ADMIN');
    expect(auth.currentRole()).toBe('ADMIN');
    expect(navSpy).toHaveBeenCalledWith('/admin/overview');
  });
});
