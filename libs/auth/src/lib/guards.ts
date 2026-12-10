import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs'
import { AuthService } from './auth.service';
import { TpmaRole } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  auth.login();
  return false;
};

export const roleGuard = (...roles: TpmaRole[]): CanActivateFn => () =>
  inject(AuthService).hasRole(...roles) || inject(Router).createUrlTree(['/forbidden']);

export function entitlementGuard(required: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.entitlementsReady().pipe(
      map((set) =>
        set.has('*') || set.has(required) ? true : router.createUrlTree(['/forbidden']),
      ),
    );
  };
}
