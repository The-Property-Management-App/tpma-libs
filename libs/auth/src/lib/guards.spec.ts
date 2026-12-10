import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { Observable, Subject, firstValueFrom, of } from 'rxjs';
import { authGuard, entitlementGuard, roleGuard } from './guards';

describe('guards', () => {
  let auth: {
    isAuthenticated: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    entitlementsReady: ReturnType<typeof vi.fn>;
  };

  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  beforeEach(() => {
    auth = { isAuthenticated: vi.fn(), hasRole: vi.fn(), login: vi.fn(), entitlementsReady: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
  });

  describe('authGuard', () => {
    const run = () => TestBed.runInInjectionContext(() => authGuard(route, state));

    it('allows authenticated users', () => {
      auth.isAuthenticated.mockReturnValue(true);

      expect(run()).toBe(true);
      expect(auth.login).not.toHaveBeenCalled();
    });

    it('blocks and starts login for unauthenticated users', () => {
      auth.isAuthenticated.mockReturnValue(false);

      expect(run()).toBe(false);
      expect(auth.login).toHaveBeenCalledOnce();
    });
  });

  describe('roleGuard', () => {
    const run = (...roles: Parameters<typeof roleGuard>) =>
      TestBed.runInInjectionContext(() => roleGuard(...roles)(route, state));

    it('allows users with a required role', () => {
      auth.hasRole.mockReturnValue(true);

      expect(run('ADMIN', 'MANAGER')).toBe(true);
      expect(auth.hasRole).toHaveBeenCalledWith('ADMIN', 'MANAGER');
    });

    it('redirects users without a required role to /forbidden', () => {
      auth.hasRole.mockReturnValue(false);

      const result = run('ADMIN');

      expect(result).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/forbidden');
    });
  });

  describe('entitlementGuard', () => {
    const run = (required: string) =>
      TestBed.runInInjectionContext(
        () => entitlementGuard(required)(route, state) as Observable<boolean | UrlTree>,
      );
    const ready = (...list: string[]) => auth.entitlementsReady.mockReturnValue(of(new Set(list)));

    it('allows users with the required entitlement', async () => {
      ready('catalog:read', 'lease:read');

      await expect(firstValueFrom(run('lease:read'))).resolves.toBe(true);
    });

    it('allows users with the "*" wildcard', async () => {
      ready('*');

      await expect(firstValueFrom(run('payment:create'))).resolves.toBe(true);
    });

    it.each([
      ['a different entitlement', ['catalog:read']],
      ['no entitlements', []],
    ])('redirects users with %s to /forbidden', async (_label, list) => {
      ready(...list);

      const result = await firstValueFrom(run('lease:read'));

      expect(result).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/forbidden');
    });

    it('does not match on prefixes or case', async () => {
      ready('lease', 'LEASE:READ');

      await expect(firstValueFrom(run('lease:read'))).resolves.toBeInstanceOf(UrlTree);
    });

    it('waits until entitlements have loaded before deciding', () => {
      const ready$ = new Subject<ReadonlySet<string>>();
      auth.entitlementsReady.mockReturnValue(ready$);
      const next = vi.fn();

      run('lease:read').subscribe(next);
      expect(next).not.toHaveBeenCalled();

      ready$.next(new Set(['lease:read']));
      expect(next).toHaveBeenCalledWith(true);
    });

    it('does not read entitlements until the guard runs', () => {
      TestBed.runInInjectionContext(() => entitlementGuard('lease:read'));

      expect(auth.entitlementsReady).not.toHaveBeenCalled();
    });
  });
});
