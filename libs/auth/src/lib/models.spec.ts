import { isTpmaRole, TPMA_ROLES } from './models';

describe('isTpmaRole', () => {
  it.each(TPMA_ROLES)('accepts known role %s', (role) => {
    expect(isTpmaRole(role)).toBe(true);
  });

  it.each([
    ['unknown string', 'SUPERUSER'],
    ['wrong case', 'admin'],
    ['empty string', ''],
    ['number', 1],
    ['null', null],
    ['undefined', undefined],
    ['object', { role: 'ADMIN' }],
    ['array', ['ADMIN']],
  ])('rejects %s', (_label, value) => {
    expect(isTpmaRole(value)).toBe(false);
  });
});
