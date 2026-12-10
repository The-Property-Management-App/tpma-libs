import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import { CLAIMS_MAPPER, ClaimsMapper, TPMA_GRAPHQL_URL } from './claims-mapper';
import { provideTpmaAuth, TpmaAuthConfig } from './provide-tpma-auth';

describe('provideTpmaAuth', () => {
  const mapper: ClaimsMapper = { map: () => ({ roles: [], orgs: [] }) };
  let init: ReturnType<typeof vi.fn>;

  const configure = (extra: Partial<TpmaAuthConfig> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTpmaAuth({
          authority: 'https://idp.example.com/realms/tpma',
          clientId: 'tpma-web',
          mapper,
          ...extra,
        }),
        { provide: AuthService, useValue: { init } },
        { provide: OidcSecurityService, useValue: {} },
      ],
    });
  };

  beforeEach(() => {
    init = vi.fn(() => of(null));
    configure();
  });

  it('provides the configured claims mapper', () => {
    expect(TestBed.inject(CLAIMS_MAPPER)).toBe(mapper);
  });

  it('runs AuthService.init as an app initializer', async () => {
    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(init).toHaveBeenCalledOnce();
  });

  it('defaults the GraphQL URL to null so entitlements are not fetched', () => {
    expect(TestBed.inject(TPMA_GRAPHQL_URL)).toBeNull();
  });

  it('provides the configured GraphQL URL', () => {
    configure({ graphqlUrl: 'http://localhost:3000/graphql' });

    expect(TestBed.inject(TPMA_GRAPHQL_URL)).toBe('http://localhost:3000/graphql');
  });
});
