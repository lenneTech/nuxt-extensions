import type { ComputedRef, Ref } from 'vue';

/**
 * One tenant the signed-in user belongs to, as the project's `mineEndpoint` lists it.
 *
 * nest-server's multi-tenancy has no tenant model of its own, so the list comes from an endpoint
 * the project provides (default `GET /tenants/mine`). It answers an array of these, without an
 * `X-Tenant-Id` header.
 */
export interface LtTenant {
  id: string;
  name: string;
  /** The user's membership role in this tenant, e.g. `'member'`, `'manager'`, `'owner'`. */
  role: string;
}

/**
 * Tenant context for nest-server's multi-tenancy (`multiTenancy` in its config): the active tenant
 * goes out as a header with every API request. Opt-in; `true` takes every default.
 *
 * @example
 * ```ts
 * export default defineNuxtConfig({
 *   ltExtensions: {
 *     tenant: { mineEndpoint: '/tenants/mine' },
 *   },
 * });
 * ```
 */
export interface LtTenantModuleOptions {
  /**
   * Cookie that keeps the selected tenant, readable during SSR. Defaults to `'lt-tenant'`, or
   * `<prefix>-tenant` when `NUXT_PUBLIC_COOKIE_PREFIX` is set (like the auth cookies).
   */
  cookieName?: string;
  /** Defaults to `true` when an object is given. */
  enabled?: boolean;
  /** Must match nest-server's `multiTenancy.headerName`. Defaults to `'x-tenant-id'`. */
  headerName?: string;
  /**
   * The project's endpoint that lists the user's tenants (see {@link LtTenant}), requested without
   * the tenant header. Defaults to `'/tenants/mine'`.
   */
  mineEndpoint?: string;
  /**
   * Must match nest-server's `multiTenancy.roleHierarchy`. Defaults to nest-server's default
   * `{ member: 1, manager: 2, owner: 3 }`. Replaces the default, it is not merged into it.
   */
  roleHierarchy?: Record<string, number>;
}

/** `ltExtensions.tenant` in the public runtime config, with every default applied. */
export interface LtTenantRuntimeConfig {
  cookieName: string;
  enabled: boolean;
  headerName: string;
  mineEndpoint: string;
  roleHierarchy: Record<string, number>;
}

/**
 * What the tenant cookie holds. `userId` binds the selection to the user who made it: for anybody
 * else it counts as no selection, so a tenant of the previous user never goes out under another
 * user's session (an expired session deletes no cookie).
 */
export interface LtTenantSelection {
  id: string;
  name?: string;
  userId: string;
}

/** The tenant a stored selection named before `load()` replaced it, for a notice. */
export interface LtReplacedTenant {
  id: string;
  name?: string;
}

/** Return type of `useLtTenant()` */
export interface UseLtTenantReturn {
  /**
   * Forget the selection and the list. `useLtAuth().signOut()` does not call it: it keeps the
   * selection by id for the same user's next sign-in (since 4.0.9). Call it where an app wants the
   * selection gone on sign-out.
   */
  clear: () => void;
  /** The user's role in the current tenant, or `null`. */
  currentRole: ComputedRef<null | string>;
  /** The current tenant from the loaded list, or `null`. */
  currentTenant: ComputedRef<LtTenant | null>;
  /** The selected tenant of the signed-in user (from the cookie, also during SSR), or `null`. */
  currentTenantId: ComputedRef<null | string>;
  /**
   * Whether the current role reaches `role`: by level for a role of `roleHierarchy`, by exact match
   * for any other, as nest-server decides `@Roles()`. A UX gate, not an authorization boundary.
   */
  hasTenantRole: (role: string) => boolean;
  /**
   * `{ [headerName]: currentTenantId }`, or `{}`. For requests the module does not reach, above
   * all during SSR, where no request gets the header on its own.
   */
  headers: ComputedRef<Record<string, string>>;
  isLoading: Readonly<Ref<boolean>>;
  /**
   * Load the user's tenants from `mineEndpoint`. A selection that is not in the list any more is
   * replaced by the first tenant (and named in `replacedTenant`); without a selection the first one
   * is selected. Throws when the request fails, and keeps the selection then.
   */
  load: () => Promise<LtTenant[]>;
  /** Set by `load()` when it replaced a selection that is no longer in the list; `select()` resets it. */
  replacedTenant: Readonly<Ref<LtReplacedTenant | null>>;
  /** Select a tenant, then refresh the page's data (`refreshNuxtData()`). Needs a signed-in user. */
  select: (id: string) => Promise<void>;
  /** The signed-in user's tenants (empty until `load()`, and for anybody else than the user who loaded them). */
  tenants: ComputedRef<LtTenant[]>;
}
