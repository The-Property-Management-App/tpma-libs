import { keycloakClaimsMapper } from './keycloak-claims-mapper';

describe('keycloakClaimsMapper', () => {
  it('maps realm roles and orgs', () => {
    const identity = keycloakClaimsMapper.map({
      realm_access: { roles: ['ADMIN', 'RESIDENT'] },
      orgs: ['org-1', 'org-2'],
    });

    expect(identity).toEqual({ roles: ['ADMIN', 'RESIDENT'], orgs: ['org-1', 'org-2'] });
  });

  it('drops roles that are not TPMA roles', () => {
    const identity = keycloakClaimsMapper.map({
      realm_access: { roles: ['offline_access', 'uma_authorization', 'MANAGER', 42, null] },
    });

    expect(identity.roles).toEqual(['MANAGER']);
  });

  it('returns empty roles when realm_access is missing', () => {
    expect(keycloakClaimsMapper.map({}).roles).toEqual([]);
  });

  it('returns empty roles when realm_access has no roles', () => {
    expect(keycloakClaimsMapper.map({ realm_access: {} }).roles).toEqual([]);
  });

  it('keeps only string orgs', () => {
    const identity = keycloakClaimsMapper.map({ orgs: ['org-1', 7, null, 'org-2', {}] });

    expect(identity.orgs).toEqual(['org-1', 'org-2']);
  });

  it.each([
    ['missing', undefined],
    ['a string', 'org-1'],
    ['an object', { id: 'org-1' }],
  ])('returns empty orgs when orgs is %s', (_label, orgs) => {
    expect(keycloakClaimsMapper.map({ orgs }).orgs).toEqual([]);
  });
});
