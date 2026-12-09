export const TPMA_ROLES = ['GUEST', 'RESIDENT', 'OWNER', 'EMPLOYEE', 'MANAGER', 'ADMIN'] as const;
export type TpmaRole = (typeof TPMA_ROLES)[number];

export interface TpmaIdentity { roles: TpmaRole[]; orgs: string[]; }
export interface TpmaUser extends TpmaIdentity { sub: string; name?: string; email?: string; }

export const isTpmaRole = (v: unknown): v is TpmaRole =>
  typeof v === 'string' && (TPMA_ROLES as readonly string[]).includes(v);
