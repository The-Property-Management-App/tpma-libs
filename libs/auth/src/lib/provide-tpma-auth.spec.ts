import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import { CLAIMS_MAPPER, ClaimsMapper } from './claims-mapper';
import { provideTpmaAuth } from './provide-tpma-auth';

describe('provideTpmaAuth', () => {
  const mapper: ClaimsMapper = { map: () => ({ roles: [], orgs: [] }) };
  let init: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    init = vi.fn(() => of(null));
    TestBed.configureTestingModule({
      providers: [
        provideTpmaAuth({ authority: 'https://idp.example.com/realms/tpma', clientId: 'tpma-web', mapper }),
        { provide: AuthService, useValue: { init } },
        { provide: OidcSecurityService, useValue: {} },
      ],
    });
  });

  it('provides the configured claims mapper', () => {
    expect(TestBed.inject(CLAIMS_MAPPER)).toBe(mapper);
  });

  it('runs AuthService.init as an app initializer', async () => {
    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(init).toHaveBeenCalledOnce();
  });
});
