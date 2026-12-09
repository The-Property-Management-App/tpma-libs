// provide-tpma-auth.ts
import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { LogLevel, provideAuth } from 'angular-auth-oidc-client';
import { firstValueFrom } from 'rxjs';
import { CLAIMS_MAPPER, ClaimsMapper } from './claims-mapper';
import { AuthService } from './auth.service';

export interface TpmaAuthConfig { authority: string; clientId: string; mapper: ClaimsMapper; }

export function provideTpmaAuth(cfg: TpmaAuthConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAuth({
      config: {
        authority: cfg.authority,
        clientId: cfg.clientId,
        redirectUrl: window.location.origin,
        postLogoutRedirectUri: window.location.origin,
        scope: 'openid profile email',
        responseType: 'code',          // auth code flow; the library adds PKCE
        silentRenew: true,
        useRefreshToken: true,
        logLevel: LogLevel.Warn,
      },
    }),
    { provide: CLAIMS_MAPPER, useValue: cfg.mapper },
    provideAppInitializer(() => firstValueFrom(inject(AuthService).init())),
  ]);
}
