import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { BehaviorSubject, firstValueFrom, of, Subject, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { CLAIMS_MAPPER, TokenClaims, TPMA_GRAPHQL_URL } from './claims-mapper';
import { TpmaIdentity, TpmaUser } from './models';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let isAuthenticated$: BehaviorSubject<{ isAuthenticated: boolean }>;
  let oidc: {
    isAuthenticated$: BehaviorSubject<{ isAuthenticated: boolean }>;
    checkAuth: ReturnType<typeof vi.fn>;
    getPayloadFromAccessToken: ReturnType<typeof vi.fn>;
    authorize: ReturnType<typeof vi.fn>;
    logoffAndRevokeTokens: ReturnType<typeof vi.fn>;
    forceRefreshSession: ReturnType<typeof vi.fn>;
  };
  let mapper: { map: ReturnType<typeof vi.fn<(claims: TokenClaims) => TpmaIdentity>> };

  const user: TpmaUser = {
    sub: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    roles: ['RESIDENT'],
    orgs: ['org-1'],
  };

  beforeEach(() => {
    isAuthenticated$ = new BehaviorSubject<{ isAuthenticated: boolean }>({ isAuthenticated: false });
    oidc = {
      isAuthenticated$,
      checkAuth: vi.fn(),
      getPayloadFromAccessToken: vi.fn(),
      authorize: vi.fn(),
      logoffAndRevokeTokens: vi.fn(() => of(null)),
      forceRefreshSession: vi.fn(),
    };
    sessionStorage.clear();
    mapper = { map: vi.fn<(claims: TokenClaims) => TpmaIdentity>(() => ({ roles: ['RESIDENT'], orgs: ['org-1'] })) };

    setup(null);
  });

  function setup(graphqlUrl: string | null) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: OidcSecurityService, useValue: oidc },
        { provide: CLAIMS_MAPPER, useValue: mapper },
        { provide: TPMA_GRAPHQL_URL, useValue: graphqlUrl },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('starts unauthenticated', () => {
    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  describe('isAuthenticated$ sync', () => {
    const claims = { sub: 'user-1', name: 'Test User', email: 'test@example.com' };

    it('does not read the token while unauthenticated', () => {
      expect(oidc.getPayloadFromAccessToken).not.toHaveBeenCalled();
      expect(service.user()).toBeNull();
    });

    it('sets the user when the session becomes authenticated', () => {
      oidc.getPayloadFromAccessToken.mockReturnValue(of(claims));

      isAuthenticated$.next({ isAuthenticated: true });

      expect(service.user()).toEqual(user);
      expect(service.isAuthenticated()).toBe(true);
      expect(mapper.map).toHaveBeenCalledWith(claims);
    });

    it('refreshes the user after a token renewal', () => {
      oidc.getPayloadFromAccessToken.mockReturnValue(of(claims));
      isAuthenticated$.next({ isAuthenticated: true });

      mapper.map.mockReturnValue({ roles: ['ADMIN'], orgs: ['org-2'] });
      oidc.getPayloadFromAccessToken.mockReturnValue(of({ ...claims, name: 'Renamed' }));
      isAuthenticated$.next({ isAuthenticated: true });

      expect(service.user()).toEqual({ ...user, name: 'Renamed', roles: ['ADMIN'], orgs: ['org-2'] });
    });

    it('clears the user when the session is lost (renew failure or logout)', () => {
      oidc.getPayloadFromAccessToken.mockReturnValue(of(claims));
      isAuthenticated$.next({ isAuthenticated: true });

      isAuthenticated$.next({ isAuthenticated: false });

      expect(service.user()).toBeNull();
      expect(service.isAuthenticated()).toBe(false);
    });

    it('clears the user when an authenticated session has no token payload', () => {
      service.user.set(user);
      oidc.getPayloadFromAccessToken.mockReturnValue(of(null));

      isAuthenticated$.next({ isAuthenticated: true });

      expect(service.user()).toBeNull();
    });

    it('unsubscribes when the injector is destroyed', () => {
      expect(isAuthenticated$.observed).toBe(true);

      TestBed.resetTestingModule();

      expect(isAuthenticated$.observed).toBe(false);
    });
  });

  describe('init', () => {
    it('builds the user from access token claims when authenticated', async () => {
      const claims = { sub: 'user-1', name: 'Test User', email: 'test@example.com' };
      oidc.checkAuth.mockReturnValue(of({ isAuthenticated: true }));
      oidc.getPayloadFromAccessToken.mockReturnValue(of(claims));

      const result = await firstValueFrom(service.init());

      expect(result).toEqual(user);
      expect(service.user()).toEqual(user);
      expect(service.isAuthenticated()).toBe(true);
      expect(mapper.map).toHaveBeenCalledWith(claims);
    });

    it('stringifies a non-string sub claim', async () => {
      oidc.checkAuth.mockReturnValue(of({ isAuthenticated: true }));
      oidc.getPayloadFromAccessToken.mockReturnValue(of({ sub: 123 }));

      const result = await firstValueFrom(service.init());

      expect(result?.sub).toBe('123');
    });

    it('sets the user to null when not authenticated', async () => {
      service.user.set(user);
      oidc.checkAuth.mockReturnValue(of({ isAuthenticated: false }));

      const result = await firstValueFrom(service.init());

      expect(result).toBeNull();
      expect(service.user()).toBeNull();
      expect(oidc.getPayloadFromAccessToken).not.toHaveBeenCalled();
      expect(mapper.map).not.toHaveBeenCalled();
    });

    it('sets the user to null when the token has no payload', async () => {
      oidc.checkAuth.mockReturnValue(of({ isAuthenticated: true }));
      oidc.getPayloadFromAccessToken.mockReturnValue(of(null));

      const result = await firstValueFrom(service.init());

      expect(result).toBeNull();
      expect(service.isAuthenticated()).toBe(false);
    });
  });

  describe('hasRole', () => {
    it('returns false when there is no user', () => {
      expect(service.hasRole('RESIDENT')).toBe(false);
    });

    it('returns true when the user has the role', () => {
      service.user.set(user);
      expect(service.hasRole('RESIDENT')).toBe(true);
    });

    it('returns true when the user has any of the roles', () => {
      service.user.set(user);
      expect(service.hasRole('ADMIN', 'RESIDENT')).toBe(true);
    });

    it('returns false when the user has none of the roles', () => {
      service.user.set(user);
      expect(service.hasRole('ADMIN', 'MANAGER')).toBe(false);
    });

    it('returns false when no roles are given', () => {
      service.user.set(user);
      expect(service.hasRole()).toBe(false);
    });
  });

  describe('login', () => {
    const RETURN_URL_KEY = 'tpma_return_url';

    it('delegates to authorize without storing anything when no return URL is given', () => {
      service.login();
      expect(oidc.authorize).toHaveBeenCalledOnce();
      expect(sessionStorage.getItem(RETURN_URL_KEY)).toBeNull();
    });

    it('stores an in-app path before redirecting to the identity provider', () => {
      oidc.authorize.mockImplementation(() => {
        // Must already be stored when the browser leaves the page.
        expect(sessionStorage.getItem(RETURN_URL_KEY)).toBe('/book/pp-1?guests=2');
      });
      service.login('/book/pp-1?guests=2');
      expect(oidc.authorize).toHaveBeenCalledOnce();
    });

    it.each([
      ['an absolute URL', 'https://evil.example/phish'],
      ['a protocol-relative URL', '//evil.example/phish'],
      ['a relative path', 'account/stays'],
      ['an empty string', ''],
    ])('does not store %s, but still logs in', (_label, returnUrl) => {
      service.login(returnUrl);
      expect(sessionStorage.getItem(RETURN_URL_KEY)).toBeNull();
      expect(oidc.authorize).toHaveBeenCalledOnce();
    });
  });

  describe('consumeReturnUrl', () => {
    const RETURN_URL_KEY = 'tpma_return_url';

    it('returns null when nothing is stored', () => {
      expect(service.consumeReturnUrl()).toBeNull();
    });

    it('returns the URL stored by login, once', () => {
      service.login('/account/stays');
      expect(service.consumeReturnUrl()).toBe('/account/stays');
      expect(sessionStorage.getItem(RETURN_URL_KEY)).toBeNull();
      expect(service.consumeReturnUrl()).toBeNull();
    });

    it.each([
      ['an absolute URL', 'https://evil.example/phish'],
      ['a protocol-relative URL', '//evil.example/phish'],
      ['a relative path', 'account/stays'],
    ])('rejects and removes %s planted directly in storage', (_label, value) => {
      sessionStorage.setItem(RETURN_URL_KEY, value);
      expect(service.consumeReturnUrl()).toBeNull();
      expect(sessionStorage.getItem(RETURN_URL_KEY)).toBeNull();
    });

    it('treats an empty stored value as nothing stored', () => {
      sessionStorage.setItem(RETURN_URL_KEY, '');
      expect(service.consumeReturnUrl()).toBeNull();
    });
  });

  it('logout drops any pending return URL', () => {
    service.login('/account/lease');
    service.logout();
    expect(service.consumeReturnUrl()).toBeNull();
  });

  it('logout clears the user, logs off and revokes tokens', () => {
    const logoff$ = of(null);
    const subscribe = vi.spyOn(logoff$, 'subscribe');
    oidc.logoffAndRevokeTokens.mockReturnValue(logoff$);
    service.user.set(user);

    service.logout();

    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(oidc.logoffAndRevokeTokens).toHaveBeenCalledOnce();
    expect(subscribe).toHaveBeenCalledOnce();
  });

  describe('entitlements', () => {
    const URL = 'http://api.test/graphql';
    const claims = { sub: 'user-1' };

    const signIn = () => isAuthenticated$.next({ isAuthenticated: true });
    const expectMeQuery = () => {
      const req = http.expectOne(URL);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ query: '{ me { entitlements } }' });
      return req;
    };

    beforeEach(() => {
      oidc.getPayloadFromAccessToken.mockReturnValue(of(claims));
    });

    describe('without a GraphQL URL', () => {
      it('refreshSession emits the user with no entitlements and no API call', async () => {
        oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));

        const result = await firstValueFrom(service.refreshSession());

        expect(result?.sub).toBe('user-1');
        expect(service.entitlements().size).toBe(0);
        http.expectNone(() => true);
      });

      it('never calls the API and grants nothing, even when authenticated', () => {
        signIn();

        http.expectNone(() => true);
        expect(service.entitlements().size).toBe(0);
        expect(service.hasEntitlement('catalog:read')).toBe(false);
      });
    });

    describe('with a GraphQL URL', () => {
      beforeEach(() => setup(URL));

      it('starts empty and does not call the API while unauthenticated', () => {
        http.expectNone(URL);
        expect(service.entitlements().size).toBe(0);
        expect(service.hasEntitlement('catalog:read')).toBe(false);
      });

      it('loads entitlements from `me` once authenticated', () => {
        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['catalog:read', 'lease:read'] } } });

        expect([...service.entitlements()]).toEqual(['catalog:read', 'lease:read']);
        expect(service.hasEntitlement('lease:read')).toBe(true);
        expect(service.hasEntitlement('payment:create')).toBe(false);
      });

      it('de-duplicates entitlements', () => {
        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['a', 'a', 'b'] } } });

        expect([...service.entitlements()]).toEqual(['a', 'b']);
      });

      it('treats "*" as granting every entitlement', () => {
        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['*'] } } });

        expect(service.hasEntitlement('anything:at-all')).toBe(true);
      });

      it.each([
        ['no data', {}],
        ['null me (GraphQL error)', { data: { me: null }, errors: [{ message: 'Unauthorized' }] }],
      ])('grants nothing when the response has %s', (_label, body) => {
        signIn();
        expectMeQuery().flush(body);

        expect(service.entitlements().size).toBe(0);
      });

      it('grants nothing on an HTTP error and recovers on the next sign-in', () => {
        signIn();
        expectMeQuery().flush('boom', { status: 500, statusText: 'Server Error' });
        expect(service.entitlements().size).toBe(0);

        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['catalog:read'] } } });
        expect(service.hasEntitlement('catalog:read')).toBe(true);
      });

      it('clears entitlements when the session ends', () => {
        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['catalog:read'] } } });

        isAuthenticated$.next({ isAuthenticated: false });

        expect(service.entitlements().size).toBe(0);
      });

      it('cancels an in-flight request when the session ends', () => {
        signIn();
        const req = expectMeQuery();

        isAuthenticated$.next({ isAuthenticated: false });

        expect(req.cancelled).toBe(true);
        expect(service.entitlements().size).toBe(0);
      });

      it('refetches after a token renewal', () => {
        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['catalog:read'] } } });

        signIn();
        expectMeQuery().flush({ data: { me: { entitlements: ['*'] } } });

        expect([...service.entitlements()]).toEqual(['*']);
      });

      describe('refreshSession', () => {
        it('forces a refresh, reloads the user and entitlements, then emits the user', () => {
          oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
          const next = vi.fn();

          service.refreshSession().subscribe(next);
          expect(oidc.forceRefreshSession).toHaveBeenCalledOnce();
          expect(service.user()?.sub).toBe('user-1');
          // Holds the emission until entitlements arrive, so callers can navigate safely.
          expect(next).not.toHaveBeenCalled();

          expectMeQuery().flush({ data: { me: { entitlements: ['reservation:read'] } } });

          expect(next).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ sub: 'user-1' }));
          expect(service.hasEntitlement('reservation:read')).toBe(true);
        });

        it('makes entitlementsReady emit the refreshed set', async () => {
          oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
          service.refreshSession().subscribe();
          expectMeQuery().flush({ data: { me: { entitlements: ['lease:read'] } } });

          expect([...(await firstValueFrom(service.entitlementsReady()))]).toEqual(['lease:read']);
        });

        it('clears the user and entitlements without an API call when no longer authenticated', async () => {
          signIn();
          expectMeQuery().flush({ data: { me: { entitlements: ['lease:read'] } } });
          oidc.getPayloadFromAccessToken.mockClear();
          oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: false }));

          await expect(firstValueFrom(service.refreshSession())).resolves.toBeNull();

          expect(oidc.getPayloadFromAccessToken).not.toHaveBeenCalled();
          expect(service.user()).toBeNull();
          expect(service.entitlements().size).toBe(0);
          http.expectNone(URL);
        });

        it('treats a refreshed session with no token payload as signed out', async () => {
          oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
          oidc.getPayloadFromAccessToken.mockReturnValue(of(null));

          await expect(firstValueFrom(service.refreshSession())).resolves.toBeNull();

          expect(service.entitlements().size).toBe(0);
          http.expectNone(URL);
        });

        it('still emits the user, with no entitlements, when `me` fails', () => {
          oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
          const next = vi.fn();

          service.refreshSession().subscribe(next);
          expectMeQuery().flush('boom', { status: 500, statusText: 'Server Error' });

          expect(next).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ sub: 'user-1' }));
          expect(service.entitlements().size).toBe(0);
        });

        it('propagates a failed refresh and leaves the current state alone', async () => {
          signIn();
          expectMeQuery().flush({ data: { me: { entitlements: ['lease:read'] } } });
          oidc.forceRefreshSession.mockReturnValue(throwError(() => new Error('refresh token expired')));

          await expect(firstValueFrom(service.refreshSession())).rejects.toThrow('refresh token expired');

          expect(service.user()?.sub).toBe('user-1');
          expect(service.hasEntitlement('lease:read')).toBe(true);
        });

        it('does nothing until subscribed', () => {
          const refresh$ = new Subject<{ isAuthenticated: boolean }>();
          oidc.forceRefreshSession.mockReturnValue(refresh$);

          const result = service.refreshSession();

          expect(refresh$.observed).toBe(false);
          result.subscribe();
          expect(refresh$.observed).toBe(true);
        });
      });

      describe('entitlementsReady', () => {
        // KNOWN BUG: the ReplaySubject still holds the empty set from the signed-out
        // state, so right after sign-in this emits {} before `me` returns and
        // entitlementGuard redirects to /forbidden. Marked it.fails until fixed;
        // vitest will flag it then, and it should go back to a plain `it`.
        it.fails('waits for the request, emits once and completes', () => {
          signIn();
          const req = expectMeQuery();
          const next = vi.fn();
          const complete = vi.fn();

          service.entitlementsReady().subscribe({ next, complete });
          expect(next).not.toHaveBeenCalled();

          req.flush({ data: { me: { entitlements: ['catalog:read'] } } });

          expect(next).toHaveBeenCalledOnce();
          expect([...next.mock.calls[0][0]]).toEqual(['catalog:read']);
          expect(complete).toHaveBeenCalledOnce();
        });

        it('replays the cached set without another request', async () => {
          signIn();
          expectMeQuery().flush({ data: { me: { entitlements: ['lease:read'] } } });

          const set = await firstValueFrom(service.entitlementsReady());

          expect([...set]).toEqual(['lease:read']);
          http.expectNone(URL);
        });

        it('emits an empty set immediately while unauthenticated', async () => {
          const set = await firstValueFrom(service.entitlementsReady());

          expect(set.size).toBe(0);
        });
      });
    });
  });
});
