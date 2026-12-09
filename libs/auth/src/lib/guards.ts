// guards.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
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
