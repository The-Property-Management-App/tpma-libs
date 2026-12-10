import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { BehaviorSubject, firstValueFrom, of } from 'rxjs';
import { AuthService } from './auth.service';
import { CLAIMS_MAPPER, TokenClaims } from './claims-mapper';
import { TpmaIdentity, TpmaUser } from './models';

describe('AuthService', () => {
  let service: AuthService;
  let isAuthenticated$: BehaviorSubject<{ isAuthenticated: boolean }>;
  let oidc: {
    isAuthenticated$: BehaviorSubject<{ isAuthenticated: boolean }>;
    checkAuth: ReturnType<typeof vi.fn>;
    getPayloadFromAccessToken: ReturnType<typeof vi.fn>;
    authorize: ReturnType<typeof vi.fn>;
    logoffAndRevokeTokens: ReturnType<typeof vi.fn>;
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
    isAuthenticated$ = new BehaviorSubject({ isAuthenticated: false });
    oidc = {
      isAuthenticated$,
      checkAuth: vi.fn(),
      getPayloadFromAccessToken: vi.fn(),
      authorize: vi.fn(),
      logoffAndRevokeTokens: vi.fn(() => of(null)),
    };
    mapper = { map: vi.fn<(claims: TokenClaims) => TpmaIdentity>(() => ({ roles: ['RESIDENT'], orgs: ['org-1'] })) };

    TestBed.configureTestingModule({
      providers: [
        { provide: OidcSecurityService, useValue: oidc },
        { provide: CLAIMS_MAPPER, useValue: mapper },
      ],
    });
    service = TestBed.inject(AuthService);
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

  it('login delegates to authorize', () => {
    service.login();
    expect(oidc.authorize).toHaveBeenCalledOnce();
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
});
