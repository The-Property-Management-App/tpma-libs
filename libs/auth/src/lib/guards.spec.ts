import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { authGuard, roleGuard } from './guards';

describe('guards', () => {
  let auth: {
    isAuthenticated: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
  };

  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  beforeEach(() => {
    auth = { isAuthenticated: vi.fn(), hasRole: vi.fn(), login: vi.fn() };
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
});
