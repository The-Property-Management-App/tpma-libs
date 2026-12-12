import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  auth.login();
  return false;
};

export function entitlementGuard(...required: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.entitlementsReady().pipe(
      map((set) =>
        set.has('*') || required.every((e) => set.has(e))
          ? true
          : router.createUrlTree(['/forbidden']),
      ),
    );
  };
}
