import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { catchError, map, Observable, of, ReplaySubject, switchMap, take, tap } from 'rxjs';
import { CLAIMS_MAPPER, TokenClaims, TPMA_GRAPHQL_URL } from './claims-mapper';
import { TpmaRole, TpmaUser } from './models';

const RETURN_URL_KEY = 'tpma_return_url';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private readonly mapper = inject(CLAIMS_MAPPER);
  private readonly http = inject(HttpClient);
  private readonly graphqlUrl = inject(TPMA_GRAPHQL_URL);
  private readonly entitlementsSubject = new ReplaySubject<ReadonlySet<string>>(1);

  readonly user = signal<TpmaUser | null>(null);
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly entitlements = toSignal(this.entitlementsSubject, {
    initialValue: new Set<string>(),
  });

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Keep `user` in sync after renewals, renew failures and logouts
    this.oidc.isAuthenticated$
      .pipe(
        switchMap(({ isAuthenticated }) =>
          isAuthenticated ? this.oidc.getPayloadFromAccessToken() : of(null),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((claims) => this.user.set(claims ? this.toUser(claims) : null));

    // Keep `entitlements` in sync with authentication changes
    this.oidc.isAuthenticated$
      .pipe(
        switchMap(({ isAuthenticated }) =>
          isAuthenticated ? this.fetchEntitlements() : of(new Set<string>()),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((set) => this.entitlementsSubject.next(set));
  }

  login(returnUrl?: string): void {
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
      sessionStorage.setItem(RETURN_URL_KEY, returnUrl);
    }
    this.oidc.authorize();
  }

  consumeReturnUrl(): string | null {
    const url = sessionStorage.getItem(RETURN_URL_KEY);
    if (!url) return null;
    sessionStorage.removeItem(RETURN_URL_KEY);
    return url.startsWith('/') && !url.startsWith('//') ? url : null;
  }

  logout(): void {
    sessionStorage.removeItem(RETURN_URL_KEY);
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

  /** Exchanges the refresh token for a fresh access token and reloads entitlements. */
  refreshSession(): Observable<TpmaUser | null> {
    return this.oidc.forceRefreshSession().pipe(
      switchMap((r) => (r.isAuthenticated ? this.oidc.getPayloadFromAccessToken() : of(null))),
      map((claims: TokenClaims | null) => (claims ? this.toUser(claims) : null)),
      tap((u) => this.user.set(u)),
      switchMap((u) =>
        (u ? this.fetchEntitlements() : of(new Set<string>())).pipe(
          tap((set) => this.entitlementsSubject.next(set)),
          map(() => u),
        ),
      ),
    );
  }

  hasRole(...roles: TpmaRole[]): boolean {
    const u = this.user();
    return !!u && roles.some((r) => u.roles.includes(r));
  }

  hasEntitlement(required: string): boolean {
    const set = this.entitlements();
    return set.has('*') || set.has(required);
  }

  /** Emits once, after the current entitlements have loaded. Used by the guard. */
  entitlementsReady(): Observable<ReadonlySet<string>> {
    return this.entitlementsSubject.pipe(take(1));
  }

  private toUser(claims: TokenClaims): TpmaUser {
    return {
      sub: String(claims['sub']),
      name: claims['name'] as string | undefined,
      email: claims['email'] as string | undefined,
      ...this.mapper.map(claims),
    };
  }

  private fetchEntitlements(): Observable<ReadonlySet<string>> {
    if (!this.graphqlUrl) return of(new Set<string>());
    return this.http
      .post<{ data?: { me?: { entitlements: string[] } } }>(this.graphqlUrl, {
        query: '{ me { entitlements } }',
      })
      .pipe(
        map((r) => new Set(r.data?.me?.entitlements ?? [])),
        catchError(() => of(new Set<string>())),
      );
  }
}
