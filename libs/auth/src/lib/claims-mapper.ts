import { InjectionToken } from '@angular/core';
import { TpmaIdentity } from './models';

export type TokenClaims = Record<string, unknown>;
export interface ClaimsMapper { map(claims: TokenClaims): TpmaIdentity; }
export const CLAIMS_MAPPER = new InjectionToken<ClaimsMapper>('CLAIMS_MAPPER');
export const TPMA_GRAPHQL_URL = new InjectionToken<string | null>('TPMA_GRAPHQL_URL');
