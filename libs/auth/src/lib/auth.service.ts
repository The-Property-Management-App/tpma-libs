// auth.service.ts
import { computed, inject, Injectable, signal } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { map, Observable, of, switchMap, tap } from 'rxjs';
import { CLAIMS_MAPPER, TokenClaims } from './claims-mapper';
import { TpmaRole, TpmaUser } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private readonly mapper = inject(CLAIMS_MAPPER);

  readonly user = signal<TpmaUser | null>(null);
  readonly isAuthenticated = computed(() => this.user() !== null);

  init(): Observable<TpmaUser | null> {
    return this.oidc.checkAuth().pipe(
      switchMap((r) => (r.isAuthenticated ? this.oidc.getPayloadFromAccessToken() : of(null))),
      map((claims: TokenClaims | null) => (claims ? this.toUser(claims) : null)),
      tap((u) => this.user.set(u)),
    );
  }

  hasRole(...roles: TpmaRole[]): boolean {
    const u = this.user();
    return !!u && roles.some((r) => u.roles.includes(r));
  }

  login(): void { this.oidc.authorize(); }
  logout(): void { this.user.set(null); this.oidc.logoff().subscribe(); }

  private toUser(claims: TokenClaims): TpmaUser {
    return {
      sub: String(claims['sub']),
      name: claims['name'] as string | undefined,
      email: claims['email'] as string | undefined,
      ...this.mapper.map(claims),
    };
  }
}
