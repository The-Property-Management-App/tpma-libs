import { ClaimsMapper } from './claims-mapper';
import { isTpmaRole } from './models';

export const keycloakClaimsMapper: ClaimsMapper = {
  map(claims) {
    const realm = claims['realm_access'] as { roles?: unknown[] } | undefined;
    const orgs = claims['orgs'];
    return {
      roles: (realm?.roles ?? []).filter(isTpmaRole),
      orgs: Array.isArray(orgs) ? orgs.filter((o): o is string => typeof o === 'string') : [],
    };
  },
};
