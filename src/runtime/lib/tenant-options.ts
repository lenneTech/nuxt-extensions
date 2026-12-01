/**
 * Defaults and pure helpers of the tenant context (`ltExtensions.tenant`).
 *
 * No `#imports` here: `module.ts` calls {@link resolveLtTenantOptions} at build time, where Nuxt's
 * virtual modules do not exist.
 */

import type { LtTenantModuleOptions, LtTenantRuntimeConfig } from '../types/tenant';

/** nest-server's default `multiTenancy.headerName`. */
export const LT_TENANT_HEADER_DEFAULT = 'x-tenant-id';
/** Default name of the cookie that keeps the selected tenant. */
export const LT_TENANT_COOKIE_DEFAULT = 'lt-tenant';
/** Default endpoint that lists the user's tenants (provided by the project, not by nest-server). */
export const LT_TENANT_MINE_ENDPOINT_DEFAULT = '/tenants/mine';
/** nest-server's `DEFAULT_ROLE_HIERARCHY`. */
export const LT_TENANT_ROLE_HIERARCHY_DEFAULT: Readonly<Record<string, number>> = Object.freeze({ member: 1, manager: 2, owner: 3 });

/** Lifetime of the tenant cookie: a preference, so it outlives a session (180 days). */
export const LT_TENANT_COOKIE_MAX_AGE = 60 * 60 * 24 * 180;
/** `useState` key of the loaded tenant list (with the user it was loaded for). */
export const LT_TENANT_LIST_STATE_KEY = 'lt-tenant-list';
/** `useState` key of the selection `load()` replaced. */
export const LT_TENANT_REPLACED_STATE_KEY = 'lt-tenant-replaced';

/** An HTTP header name (RFC 9110 token). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9a-z-]+$/;

/**
 * `ltExtensions.tenant` with every default applied: `undefined` / `false` is off, `true` and an
 * object are on (unless the object says `enabled: false`).
 *
 * A custom `roleHierarchy` replaces the default instead of being merged into it: nest-server's own
 * `multiTenancy.roleHierarchy` does the same, and a merged one would accept roles the API does not
 * know. Never put this default into the module's `defaults` either, which `defu` would merge.
 */
export function resolveLtTenantOptions(option: boolean | LtTenantModuleOptions | null | undefined): LtTenantRuntimeConfig {
  const given: LtTenantModuleOptions = option && typeof option === 'object' ? option : {};
  const enabled = option === true || (!!option && typeof option === 'object' && option.enabled !== false);

  const headerName = given.headerName?.trim().toLowerCase();
  const cookieName = given.cookieName?.trim().replace(/[^A-Za-z0-9._-]/g, '');
  const mineEndpoint = given.mineEndpoint?.trim();
  const hierarchy = Object.entries(given.roleHierarchy ?? {}).filter(([, level]) => typeof level === 'number' && Number.isFinite(level));

  return {
    cookieName: cookieName || LT_TENANT_COOKIE_DEFAULT,
    enabled,
    headerName: headerName && HEADER_NAME.test(headerName) ? headerName : LT_TENANT_HEADER_DEFAULT,
    mineEndpoint: mineEndpoint ? (mineEndpoint.startsWith('/') ? mineEndpoint : `/${mineEndpoint}`) : LT_TENANT_MINE_ENDPOINT_DEFAULT,
    roleHierarchy: hierarchy.length ? Object.fromEntries(hierarchy) : { ...LT_TENANT_ROLE_HIERARCHY_DEFAULT },
  };
}

/**
 * Whether `currentRole` reaches `required`, decided as nest-server decides `@Roles()` on the tenant
 * header path: a role of `hierarchy` by level (a higher level includes every lower one), any other
 * role by exact match only. No role reaches nothing.
 *
 * A UX gate: the API decides with the membership it reads itself.
 */
export function hasLtTenantRole(currentRole: null | string | undefined, required: string, hierarchy: Readonly<Record<string, number>> = LT_TENANT_ROLE_HIERARCHY_DEFAULT): boolean {
  if (!currentRole || !required) {
    return false;
  }
  if (!Object.hasOwn(hierarchy, required)) {
    return currentRole === required;
  }
  return Object.hasOwn(hierarchy, currentRole) && hierarchy[currentRole]! >= hierarchy[required]!;
}
