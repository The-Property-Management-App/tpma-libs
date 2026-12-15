import { InjectionToken } from '@angular/core';

export interface TpmaApiConfig {
  /** Full GraphQL endpoint, e.g. http://localhost:3000/graphql */
  graphqlUrl: string;
  /** Base URL for property and landing images, with no trailing slash */
  imageBaseUrl: string;
}

export const TPMA_API_CONFIG = new InjectionToken<TpmaApiConfig>('TPMA_API_CONFIG');
