import { computed, inject, Injectable, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { catchError, map, Observable, of, shareReplay, switchMap, take, tap } from 'rxjs';
import { CLAIMS_MAPPER, TokenClaims, TPMA_GRAPHQL_URL } from './claims-mapper';
import { TpmaRole, TpmaUser } from './models';
import { HttpClient } from "@angular/common/http";

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private readonly mapper = inject(CLAIMS_MAPPER);

  readonly user = signal<TpmaUser | null>(null);
  private readonly http = inject(HttpClient);
  private readonly graphqlUrl = inject(TPMA_GRAPHQL_URL);
  readonly isAuthenticated = computed(() => this.user() !== null);

  constructor() {
    // Keep `user` in sync after renewals, renew failures and logouts
    this.oidc.isAuthenticated$
      .pipe(
        switchMap(({ isAuthenticated }) =>
          isAuthenticated ? this.oidc.getPayloadFromAccessToken() : of(null)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((claims) => this.user.set(claims ? this.toUser(claims) : null));
  }

  login(): void { this.oidc.authorize(); }

  logout(): void {
    this.user.set(null);
    this.oidc.logoffAndRevokeTokens().subscribe();
  }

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

  private toUser(claims: TokenClaims): TpmaUser {
    return {
      sub: String(claims['sub']),
      name: claims['name'] as string | undefined,
      email: claims['email'] as string | undefined,
      ...this.mapper.map(claims),
    };
  }

  private readonly entitlements$: Observable<ReadonlySet<string>> = this.oidc.isAuthenticated$.pipe(
    switchMap(({ isAuthenticated }) =>
      isAuthenticated && this.graphqlUrl
        ? this.http
          .post<{ data?: { me?: { entitlements: string[] } } }>(this.graphqlUrl, {
            query: '{ me { entitlements } }',
          })
          .pipe(
            map((r) => r.data?.me?.entitlements ?? []),
            catchError(() => of<string[]>([])),
          )
        : of<string[]>([]),
    ),
    map((list) => new Set(list)),
    shareReplay({ bufferSize: 1, refCount: false }),
  );
  readonly entitlements = toSignal(this.entitlements$, { initialValue: new Set<string>() });
  hasEntitlement(required: string): boolean {
    const set = this.entitlements();
    return set.has('*') || set.has(required);
  }
  /** Emits once, after the current entitlements have loaded. Used by the guard. */
  entitlementsReady(): Observable<ReadonlySet<string>> {
    return this.entitlements$.pipe(take(1));
  }
}
