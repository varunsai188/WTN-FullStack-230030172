import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { APP_RUNTIME_CONFIG } from '../services/app-runtime.config';
import { AuthService } from '../services/auth.service';
import { roleGuard } from './role.guard';

const API_BASE = 'http://localhost:8080/api/v1';

describe('roleGuard', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_RUNTIME_CONFIG,
          useValue: { useMockApi: false, apiBaseUrl: API_BASE },
        },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('waits for silent auth initialization before allowing a matching role', async () => {
    const guard = roleGuard('INSTRUCTOR');
    const resultPromise = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    ) as Promise<boolean | UrlTree>;

    const req = httpMock.expectOne(`${API_BASE}/auth/refresh`);
    req.flush({
      accessToken: 'ins-jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'ins-1', email: 'ins@learnsphere.edu', role: 'INSTRUCTOR', status: 'ACTIVE' },
    });

    const result = await resultPromise;
    expect(result).toBe(true);
    expect(auth.isInitialized()).toBe(true);
  });

  it('redirects unauthenticated users to /login after initialization fails', async () => {
    const guard = roleGuard('STUDENT');
    const resultPromise = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    ) as Promise<boolean | UrlTree>;

    httpMock.expectOne(`${API_BASE}/auth/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });

    const result = await resultPromise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('redirects authenticated users with a different role to their own dashboard', async () => {
    const guard = roleGuard('ADMIN');
    const resultPromise = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    ) as Promise<boolean | UrlTree>;

    httpMock.expectOne(`${API_BASE}/auth/refresh`).flush({
      accessToken: 'stu-jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'stu-1', email: 'stu@learnsphere.edu', role: 'STUDENT', status: 'ACTIVE' },
    });

    const result = await resultPromise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/student/overview');
  });
});
