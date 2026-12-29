import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthResponse } from '../models/api.models';
import { APP_RUNTIME_CONFIG } from '../services/app-runtime.config';
import { AuthService } from '../services/auth.service';
import { AuthTokenService } from '../services/auth-token.service';
import { authInterceptor } from './auth.interceptor';
import { CORRELATION_ID_HEADER, correlationIdInterceptor } from './correlation-id.interceptor';

const API_BASE = 'http://localhost:8080/api/v1';

describe('HTTP Interceptors (correlationId + auth)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokenStore: AuthTokenService;
  let auth: AuthService;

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

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    tokenStore = TestBed.inject(AuthTokenService);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds X-Correlation-Id to API calls and preserves caller-supplied header', () => {
    http.get(`${API_BASE}/courses`).subscribe();
    const autoReq = httpMock.expectOne(`${API_BASE}/courses`);
    expect(autoReq.request.headers.get(CORRELATION_ID_HEADER)).toBeTruthy();
    autoReq.flush({ content: [] });

    http
      .get(`${API_BASE}/categories`, { headers: { [CORRELATION_ID_HEADER]: 'trace-1234' } })
      .subscribe();
    const customReq = httpMock.expectOne(`${API_BASE}/categories`);
    expect(customReq.request.headers.get(CORRELATION_ID_HEADER)).toBe('trace-1234');
    customReq.flush([]);

    http.get('https://cdn.example.com/asset.png').subscribe();
    const extReq = httpMock.expectOne('https://cdn.example.com/asset.png');
    expect(extReq.request.headers.has(CORRELATION_ID_HEADER)).toBe(false);
    extReq.flush(null);
  });

  it('injects Bearer token on protected API requests and omits it on public auth routes', () => {
    tokenStore.setToken('in-memory-jwt', 900);

    http.get(`${API_BASE}/users/me`).subscribe();
    const meReq = httpMock.expectOne(`${API_BASE}/users/me`);
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer in-memory-jwt');
    expect(meReq.request.withCredentials).toBe(false);
    meReq.flush({});

    http.post(`${API_BASE}/auth/login`, { email: 'a@b.edu', password: 'Password1' }).subscribe();
    const loginReq = httpMock.expectOne(`${API_BASE}/auth/login`);
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    expect(loginReq.request.withCredentials).toBe(true);
    loginReq.flush({});
  });

  it('performs single-flight 401 refresh and replays all concurrent requests once', async () => {
    tokenStore.setToken('expired-jwt', 60);

    const p1 = firstValueFrom(http.get<{ ok: number }>(`${API_BASE}/users/me`));
    const p2 = firstValueFrom(http.get<{ ok: number }>(`${API_BASE}/enrollments/me`));
    const p3 = firstValueFrom(http.get<{ ok: number }>(`${API_BASE}/certificates/me`));

    const r1 = httpMock.expectOne(`${API_BASE}/users/me`);
    const r2 = httpMock.expectOne(`${API_BASE}/enrollments/me`);
    const r3 = httpMock.expectOne(`${API_BASE}/certificates/me`);

    r1.flush({ title: 'Unauthorized', status: 401, detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    r2.flush({ title: 'Unauthorized', status: 401, detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    r3.flush({ title: 'Unauthorized', status: 401, detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    // Exactly ONE refresh call must be issued for all three concurrent 401s.
    const refreshReq = httpMock.expectOne(`${API_BASE}/auth/refresh`);
    expect(refreshReq.request.withCredentials).toBe(true);
    const refreshed: AuthResponse = {
      accessToken: 'fresh-jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'stu-1', email: 'student@learnsphere.edu', role: 'STUDENT', status: 'ACTIVE' },
    };
    refreshReq.flush(refreshed);

    // All three requests replay with the rotated Bearer token.
    const retry1 = httpMock.expectOne(`${API_BASE}/users/me`);
    const retry2 = httpMock.expectOne(`${API_BASE}/enrollments/me`);
    const retry3 = httpMock.expectOne(`${API_BASE}/certificates/me`);

    expect(retry1.request.headers.get('Authorization')).toBe('Bearer fresh-jwt');
    expect(retry2.request.headers.get('Authorization')).toBe('Bearer fresh-jwt');
    expect(retry3.request.headers.get('Authorization')).toBe('Bearer fresh-jwt');

    retry1.flush({ ok: 1 });
    retry2.flush({ ok: 2 });
    retry3.flush({ ok: 3 });

    const [res1, res2, res3] = await Promise.all([p1, p2, p3]);
    expect(res1.ok).toBe(1);
    expect(res2.ok).toBe(2);
    expect(res3.ok).toBe(3);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('clears in-memory session and propagates error when refresh fails', async () => {
    tokenStore.setToken('expired-jwt', 60);
    let caughtStatus = 0;

    const promise = firstValueFrom(http.get(`${API_BASE}/users/me`)).catch((err) => {
      caughtStatus = err.status;
    });

    httpMock.expectOne(`${API_BASE}/users/me`).flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${API_BASE}/auth/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });

    await promise;
    expect(caughtStatus).toBe(401);
    expect(tokenStore.getToken()).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });

  it('never retries more than once when the replayed request still returns 401', async () => {
    tokenStore.setToken('old-jwt', 60);
    let caughtStatus = 0;

    const promise = firstValueFrom(http.get(`${API_BASE}/users/me`)).catch((err) => {
      caughtStatus = err.status;
    });

    httpMock.expectOne(`${API_BASE}/users/me`).flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${API_BASE}/auth/refresh`).flush({
      accessToken: 'still-rejected-jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: { id: 'stu-1', email: 'student@learnsphere.edu', role: 'STUDENT', status: 'ACTIVE' },
    });

    const retried = httpMock.expectOne(`${API_BASE}/users/me`);
    expect(retried.request.headers.get('Authorization')).toBe('Bearer still-rejected-jwt');
    retried.flush({}, { status: 401, statusText: 'Unauthorized' });

    await promise;
    expect(caughtStatus).toBe(401);
    // No second refresh request should be sent.
    httpMock.expectNone(`${API_BASE}/auth/refresh`);
  });

  it('does not trigger refresh for 401 on public auth endpoints or unauthenticated requests', async () => {
    let loginErrorStatus = 0;
    const loginPromise = firstValueFrom(
      http.post(`${API_BASE}/auth/login`, { email: 'x@y.edu', password: 'wrong' })
    ).catch((err) => {
      loginErrorStatus = err.status;
    });
    httpMock.expectOne(`${API_BASE}/auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    await loginPromise;
    expect(loginErrorStatus).toBe(401);
    httpMock.expectNone(`${API_BASE}/auth/refresh`);

    let anonStatus = 0;
    const anonPromise = firstValueFrom(http.get(`${API_BASE}/courses`)).catch((err) => {
      anonStatus = err.status;
    });
    httpMock.expectOne(`${API_BASE}/courses`).flush({}, { status: 401, statusText: 'Unauthorized' });
    await anonPromise;
    expect(anonStatus).toBe(401);
    httpMock.expectNone(`${API_BASE}/auth/refresh`);
  });
});
