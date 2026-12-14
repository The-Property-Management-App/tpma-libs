import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { LogLevel, provideAuth } from 'angular-auth-oidc-client';
import { firstValueFrom } from 'rxjs';
import { CLAIMS_MAPPER, ClaimsMapper, TPMA_GRAPHQL_URL } from './claims-mapper';
import { AuthService } from './auth.service';

export interface TpmaAuthConfig {
  authority: string;
  clientId: string;
  mapper: ClaimsMapper;
  /** URL prefixes that get the bearer token, e.g. ['http://localhost:3000/'] */
  secureRoutes?: string[];
  graphqlUrl?: string;
  postLoginPath?: string;
}
export function provideTpmaAuth(cfg: TpmaAuthConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAuth({
      config: {
        authority: cfg.authority,
        clientId: cfg.clientId,
        redirectUrl: window.location.origin,
        postLoginRoute: cfg.postLoginPath ?? '',
        postLogoutRedirectUri: window.location.origin,
        scope: 'openid profile email',
        responseType: 'code',
        silentRenew: true,
        useRefreshToken: true,
        logLevel: LogLevel.Warn,
        disableRefreshTokenOfflineAccessScopeWarning: true,
        secureRoutes: cfg.secureRoutes ?? [],
      },
    }),
    { provide: CLAIMS_MAPPER, useValue: cfg.mapper },
    { provide: TPMA_GRAPHQL_URL, useValue: cfg.graphqlUrl ?? null },
    provideAppInitializer(() => firstValueFrom(inject(AuthService).init())),
  ]);
}
