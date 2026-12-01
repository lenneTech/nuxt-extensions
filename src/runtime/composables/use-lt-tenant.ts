/**
 * Tenant context for nest-server's multi-tenancy (`ltExtensions.tenant`, opt-in).
 *
 * nest-server selects the tenant of a request by a header (`multiTenancy.headerName`, default
 * `x-tenant-id`). This composable keeps the user's selection in a cookie (readable during SSR) and
 * loads the user's tenants from an endpoint the project provides; the module sends the header with
 * every API request in the browser (`fetch`, which `$fetch`, `useFetch`, `ltAuthFetch` and the
 * generated SDK use, and TUS uploads).
 *
 * @example
 * ```typescript
 * const { tenants, currentTenant, load, select, hasTenantRole } = useLtTenant();
 * await load();
 * if (hasTenantRole('owner')) { ... }
 * await select(otherTenantId); // refreshes the page's data
 * ```
 */

import { computed, readonly, refreshNuxtData, useCookie, useNuxtApp, useRequestHeaders, useState } from '#imports';

import { buildLtApiUrl, getLtTenantConfig, getLtTenantCookieName, ltAuthFetch, toLtTenantSelection } from '../lib/auth-state';
import { hasLtTenantRole, LT_TENANT_COOKIE_MAX_AGE, LT_TENANT_LIST_STATE_KEY, LT_TENANT_REPLACED_STATE_KEY } from '../lib/tenant-options';
import type { LtReplacedTenant, LtTenant, LtTenantSelection, UseLtTenantReturn } from '../types';
import { useLtAuth } from './auth/use-lt-auth';

/** One entry of the `mineEndpoint` answer, or `null` without an id (`_id` counts, as Mongo sends it). */
function toLtTenant(value: unknown): LtTenant | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const entry = value as Record<string, unknown>;
  const id = entry.id ?? entry._id;
  if ((typeof id !== 'string' && typeof id !== 'number') || id === '') {
    return null;
  }
  return { id: String(id), name: typeof entry.name === 'string' ? entry.name : '', role: typeof entry.role === 'string' ? entry.role : '' };
}

export function useLtTenant(): UseLtTenantReturn {
  const config = getLtTenantConfig();
  const cookieName = getLtTenantCookieName(config);
  const { user } = useLtAuth();
  const nuxtApp = useNuxtApp();

  const selection = useCookie<LtTenantSelection | null>(cookieName, { maxAge: LT_TENANT_COOKIE_MAX_AGE, sameSite: 'lax' });
  const listState = useState<{ tenants: LtTenant[]; userId: string } | null>(LT_TENANT_LIST_STATE_KEY, () => null);
  const replaced = useState<LtReplacedTenant | null>(LT_TENANT_REPLACED_STATE_KEY, () => null);
  const isLoading = useState<boolean>('lt-tenant-loading', () => false);

  // Read now, while the Nuxt context exists: `load()` may run after an `await` of its caller, where
  // `useRuntimeConfig()` throws during SSR and `buildLtApiUrl()` would fall back to a bare path.
  const requestCookie = import.meta.server ? useRequestHeaders(['cookie']).cookie : undefined;
  const mineUrl = config ? buildLtApiUrl(config.mineEndpoint) : '';

  const userId = computed<null | string>(() => {
    const id = user.value?.id;
    return id === undefined || id === null || id === '' ? null : String(id);
  });

  /** The stored selection, if the signed-in user made it. */
  const ownSelection = computed<LtTenantSelection | null>(() => {
    const stored = toLtTenantSelection(selection.value);
    return config && stored && userId.value && stored.userId === userId.value ? stored : null;
  });

  const currentTenantId = computed<null | string>(() => ownSelection.value?.id ?? null);
  const tenants = computed<LtTenant[]>(() => (listState.value && listState.value.userId === userId.value ? listState.value.tenants : []));
  const currentTenant = computed<LtTenant | null>(() => tenants.value.find((tenant) => tenant.id === currentTenantId.value) ?? null);
  const currentRole = computed<null | string>(() => currentTenant.value?.role || null);
  const headers = computed<Record<string, string>>(() => (config && currentTenantId.value ? { [config.headerName]: currentTenantId.value } : {}));

  function hasTenantRole(role: string): boolean {
    return !!config && hasLtTenantRole(currentRole.value, role, config.roleHierarchy);
  }

  /**
   * Store a selection, or delete it. In the browser the cookie is written at once, so a request
   * started right after (`refreshNuxtData()` in `select()`) already carries the new tenant. During
   * SSR only a selection is written, never a deletion: a `null` write would send a Set-Cookie that
   * deletes what the browser holds.
   */
  function writeSelection(next: LtTenantSelection | null): void {
    if (import.meta.client) {
      const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
      document.cookie = next
        ? `${cookieName}=${encodeURIComponent(JSON.stringify(next))}; path=/; max-age=${LT_TENANT_COOKIE_MAX_AGE}; samesite=lax${secure}`
        : `${cookieName}=; path=/; max-age=0; samesite=lax${secure}`;
      selection.value = next;
    } else if (next) {
      selection.value = next;
    }
  }

  /**
   * `GET <mineEndpoint>` without the tenant header (see `isLtTenantScopedUrl`). In the browser
   * through `ltAuthFetch`; during SSR with the visitor's cookies, which a server-side fetch does not
   * send on its own.
   */
  async function fetchTenants(): Promise<LtTenant[]> {
    const url = mineUrl;
    const init: RequestInit = { headers: { accept: 'application/json' }, method: 'GET' };
    const response = import.meta.client
      ? await ltAuthFetch(url, init)
      : await fetch(url, { ...init, headers: { accept: 'application/json', ...(requestCookie ? { cookie: requestCookie } : {}) } });
    // The path only: during SSR the URL holds the server-only NUXT_API_URL.
    if (!response.ok) {
      throw new Error(`[LtTenant] GET ${config!.mineEndpoint} answered ${response.status}`);
    }
    const body: unknown = await response.json();
    if (!Array.isArray(body)) {
      throw new TypeError(`[LtTenant] GET ${config!.mineEndpoint} answered no list`);
    }
    return body.map(toLtTenant).filter((tenant): tenant is LtTenant => tenant !== null);
  }

  /**
   * Bring the stored selection in line with `list`: keep it (with the current name), replace it by
   * the first tenant and name it in `replacedTenant`, or delete it when the list is empty.
   */
  function reconcileSelection(list: LtTenant[], uid: string): void {
    const stored = ownSelection.value;
    const kept = stored ? list.find((tenant) => tenant.id === stored.id) : undefined;
    if (kept) {
      if (kept.name !== stored?.name) {
        writeSelection({ id: kept.id, name: kept.name, userId: uid });
      }
      return;
    }
    if (stored) {
      replaced.value = stored.name ? { id: stored.id, name: stored.name } : { id: stored.id };
    }
    const first = list[0];
    writeSelection(first ? { id: first.id, name: first.name, userId: uid } : null);
  }

  async function load(): Promise<LtTenant[]> {
    const uid = userId.value;
    if (!config || !uid) {
      return [];
    }
    // The server render of this page loaded the list for this user; the payload brought it. Asking
    // again would hold up hydration for a second identical request. The selection is reconciled
    // all the same: the server never deletes a cookie (see `writeSelection`), so after a user lost
    // their last tenant the browser still holds it, and every request would carry it.
    if (import.meta.client && nuxtApp.isHydrating && listState.value?.userId === uid) {
      reconcileSelection(listState.value.tenants, uid);
      return listState.value.tenants;
    }
    isLoading.value = true;
    try {
      const list = await fetchTenants();
      if (userId.value !== uid) {
        // Signed out or another user while the request was on its way: their list is not this one.
        return list;
      }
      listState.value = { tenants: list, userId: uid };
      reconcileSelection(list, uid);
      return list;
    } finally {
      isLoading.value = false;
    }
  }

  async function select(id: string): Promise<void> {
    const uid = userId.value;
    if (!config || !uid) {
      throw new Error('[LtTenant] select() needs ltExtensions.tenant and a signed-in user');
    }
    const name = tenants.value.find((tenant) => tenant.id === id)?.name;
    writeSelection(name ? { id, name, userId: uid } : { id, userId: uid });
    replaced.value = null;
    await refreshNuxtData();
  }

  function clear(): void {
    listState.value = null;
    replaced.value = null;
    writeSelection(null);
  }

  return {
    clear,
    currentRole,
    currentTenant,
    currentTenantId,
    hasTenantRole,
    headers,
    isLoading: readonly(isLoading),
    load,
    replacedTenant: readonly(replaced),
    select,
    tenants,
  };
}
