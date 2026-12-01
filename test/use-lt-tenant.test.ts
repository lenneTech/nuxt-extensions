/**
 * `useLtTenant()`: the user's tenants, the selection, the role check, and what `signOut()` keeps.
 *
 * The selection lives in a cookie bound to the user who made it (`userId`): an expired session
 * deletes nothing, so without that binding the next user on the device would send the previous
 * user's tenant. `load()` repairs a selection the list no longer contains and names it for a notice.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLtAuth } from '../src/runtime/composables/auth/use-lt-auth';
import { useLtTenant } from '../src/runtime/composables/use-lt-tenant';
import { getLtTenantHeaderFor } from '../src/runtime/lib/auth-state';
import { resolveLtTenantOptions } from '../src/runtime/lib/tenant-options';
import { clearAllCookies, readCookieValue } from './stubs/cookies';
import {
  refreshNuxtDataCalls,
  resetStubReactiveStores,
  resetStubRequestHeaders,
  resetStubRuntimeConfig,
  setStubCookieRefsPerCall,
  setStubRequestHeaders,
  setStubRuntimeConfig,
  setStubRuntimeConfigThrows,
  useCookie,
  useNuxtApp,
  useState,
} from './stubs/imports';
import { resetTestRenderScope, setTestRenderScope } from './stubs/render-scope';

vi.mock('../src/runtime/composables/use-lt-auth-client', () => ({
  useLtAuthClient: () => ({
    changePassword: () => {},
    passkey: {},
    signIn: { email: async () => ({}) },
    signOut: async () => ({}),
    signUp: { email: async () => ({}) },
    twoFactor: {},
    useSession: () => ({ value: { data: null, isPending: false } }),
  }),
}));

const API = 'https://api.example.com';
const TENANTS = [
  { id: 't1', name: 'Eins', role: 'owner' },
  { _id: 't2', name: 'Zwei', role: 'member' },
];

let fetchSpy: ReturnType<typeof vi.fn>;

function configure(tenant: Parameters<typeof resolveLtTenantOptions>[0] = true): void {
  setStubRuntimeConfig({
    apiUrl: 'http://api:3000',
    public: { apiUrl: API, ltExtensions: { auth: { basePath: '/iam' }, sync: { basePath: '/sync', enabled: false }, tenant: resolveLtTenantOptions(tenant) } },
  });
}

function signedIn(userId: string): void {
  document.cookie = `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: { email: 'someone@test.com', id: userId } }))}; path=/`;
}

function storeSelection(value: Record<string, unknown>): void {
  document.cookie = `lt-tenant=${encodeURIComponent(JSON.stringify(value))}; path=/`;
}

function storedSelection(): unknown {
  const raw = readCookieValue('lt-tenant');
  return raw ? JSON.parse(decodeURIComponent(raw)) : null;
}

function answer(status: number, body: unknown): void {
  fetchSpy.mockImplementation(async () => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status }));
}

beforeEach(() => {
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  resetStubRequestHeaders();
  clearAllCookies();
  // Nuxt's client `useCookie` reads the browser cookie on every call
  setStubCookieRefsPerCall(true);
  fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
  configure();
});

afterEach(() => {
  resetTestRenderScope();
  clearAllCookies();
  vi.unstubAllGlobals();
});

describe('useLtTenant().load()', () => {
  it('selects the first tenant when nothing is selected, without sending a tenant to the list', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    const tenant = useLtTenant();

    expect(await tenant.load()).toEqual([
      { id: 't1', name: 'Eins', role: 'owner' },
      { id: 't2', name: 'Zwei', role: 'member' },
    ]);
    expect(String(fetchSpy.mock.calls[0]![0])).toBe(`${API}/tenants/mine`);
    expect(new Headers((fetchSpy.mock.calls[0]![1] as RequestInit).headers).has('x-tenant-id')).toBe(false);
    expect(tenant.currentTenantId.value).toBe('t1');
    expect(tenant.currentTenant.value?.name).toBe('Eins');
    expect(tenant.currentRole.value).toBe('owner');
    expect(tenant.replacedTenant.value).toBeNull();
    expect(storedSelection()).toEqual({ id: 't1', name: 'Eins', userId: 'u1' });
  });

  it('keeps a selection the list still contains', async () => {
    signedIn('u1');
    storeSelection({ id: 't2', name: 'Zwei', userId: 'u1' });
    answer(200, TENANTS);
    const tenant = useLtTenant();
    expect(tenant.currentTenantId.value).toBe('t2');

    await tenant.load();
    expect(tenant.currentTenantId.value).toBe('t2');
    expect(tenant.currentRole.value).toBe('member');
    expect(tenant.hasTenantRole('member')).toBe(true);
    expect(tenant.hasTenantRole('manager')).toBe(false);
    expect(tenant.replacedTenant.value).toBeNull();
  });

  it('replaces a selection the list no longer contains by the first tenant, and names the old one', async () => {
    signedIn('u1');
    storeSelection({ id: 'gone', name: 'Alt', userId: 'u1' });
    answer(200, TENANTS);
    const tenant = useLtTenant();

    await tenant.load();
    expect(tenant.currentTenantId.value).toBe('t1');
    expect(tenant.replacedTenant.value).toEqual({ id: 'gone', name: 'Alt' });
  });

  it('deletes the selection when the user has no tenant left', async () => {
    signedIn('u1');
    storeSelection({ id: 'gone', name: 'Alt', userId: 'u1' });
    answer(200, []);
    const tenant = useLtTenant();

    await tenant.load();
    expect(tenant.currentTenantId.value).toBeNull();
    expect(tenant.replacedTenant.value).toEqual({ id: 'gone', name: 'Alt' });
    expect(storedSelection()).toBeNull();
  });

  it("ignores another user's selection: no current tenant, and no notice about it", async () => {
    signedIn('u1');
    storeSelection({ id: 't9', name: 'Fremd', userId: 'u2' });
    answer(200, TENANTS);
    const tenant = useLtTenant();
    expect(tenant.currentTenantId.value).toBeNull();
    expect(tenant.headers.value).toEqual({});

    await tenant.load();
    expect(tenant.currentTenantId.value).toBe('t1');
    expect(tenant.replacedTenant.value).toBeNull();
  });

  it('keeps the selection when the request fails', async () => {
    signedIn('u1');
    storeSelection({ id: 't2', name: 'Zwei', userId: 'u1' });
    answer(500, {});
    const tenant = useLtTenant();

    await expect(tenant.load()).rejects.toThrow('[LtTenant] GET /tenants/mine answered 500');
    expect(storedSelection()).toEqual({ id: 't2', name: 'Zwei', userId: 'u1' });
    expect(tenant.isLoading.value).toBe(false);
  });

  it('asks nothing without a signed-in user, or with the tenant context off', async () => {
    expect(await useLtTenant().load()).toEqual([]);
    signedIn('u1');
    configure(false);
    expect(await useLtTenant().load()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('takes the list the server render loaded while the page hydrates, instead of asking again', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    await useLtTenant().load(); // what the server render stored in the payload
    fetchSpy.mockClear();

    useNuxtApp().isHydrating = true;
    expect((await useLtTenant().load()).map((tenant) => tenant.id)).toEqual(['t1', 't2']);
    expect(fetchSpy).not.toHaveBeenCalled();

    useNuxtApp().isHydrating = false;
    await useLtTenant().load();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('deletes during hydration a selection the server could not delete (the user lost their last tenant)', async () => {
    signedIn('u1');
    storeSelection({ id: 'gone', name: 'Alt', userId: 'u1' });
    // What the server render stored in the payload: an empty list. It sends no deletion.
    useState('lt-tenant-list').value = { tenants: [], userId: 'u1' };

    useNuxtApp().isHydrating = true;
    const tenant = useLtTenant();
    expect(await tenant.load()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storedSelection()).toBeNull();
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});
    expect(tenant.replacedTenant.value).toEqual({ id: 'gone', name: 'Alt' });
  });

  it('asks during hydration when the stored list belongs to another user', async () => {
    signedIn('u2');
    answer(200, TENANTS);
    await useLtTenant().load();
    fetchSpy.mockClear();

    clearAllCookies();
    signedIn('u1');
    useNuxtApp().isHydrating = true;
    await useLtTenant().load();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('shows the loaded list only to the user it was loaded for', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    await useLtTenant().load();

    // Another user in the same tab: the `useState` store stays, the auth cookie changes
    clearAllCookies();
    signedIn('u2');
    expect(useLtTenant().tenants.value).toEqual([]);
  });
});

describe('useLtTenant().select() and clear()', () => {
  it('stores the selection, refreshes the data, and the next request carries the new tenant', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    const tenant = useLtTenant();
    await tenant.load();

    await tenant.select('t2');
    expect(storedSelection()).toEqual({ id: 't2', name: 'Zwei', userId: 'u1' });
    expect(tenant.currentTenantId.value).toBe('t2');
    expect(refreshNuxtDataCalls).toHaveLength(1);
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({ 'x-tenant-id': 't2' });
  });

  it('resets the notice of a replaced selection', async () => {
    signedIn('u1');
    storeSelection({ id: 'gone', name: 'Alt', userId: 'u1' });
    answer(200, TENANTS);
    const tenant = useLtTenant();
    await tenant.load();

    await tenant.select('t1');
    expect(tenant.replacedTenant.value).toBeNull();
  });

  it('refuses without a signed-in user', async () => {
    await expect(useLtTenant().select('t1')).rejects.toThrow('needs ltExtensions.tenant and a signed-in user');
  });

  it('clear() forgets the selection and the list', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    const tenant = useLtTenant();
    await tenant.load();

    tenant.clear();
    expect(storedSelection()).toBeNull();
    expect(tenant.tenants.value).toEqual([]);
    expect(tenant.currentTenantId.value).toBeNull();
  });
});

describe('useLtTenant() during SSR', () => {
  it('reads the selection from the request cookie and loads the list with the visitor cookies', async () => {
    setTestRenderScope('server');
    setStubCookieRefsPerCall(false);
    useCookie('lt-auth-state').value = { authMode: 'cookie', user: { id: 'u1' } };
    useCookie('lt-tenant').value = { id: 't2', name: 'Zwei', userId: 'u1' };
    setStubRequestHeaders({ cookie: 'iam.session_token=abc' });
    answer(200, TENANTS);

    const tenant = useLtTenant();
    expect(tenant.currentTenantId.value).toBe('t2');
    expect(tenant.headers.value).toEqual({ 'x-tenant-id': 't2' });

    await tenant.load();
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api:3000/tenants/mine');
    expect(new Headers(init.headers).get('cookie')).toBe('iam.session_token=abc');
    expect(new Headers(init.headers).has('x-tenant-id')).toBe(false);
    expect(tenant.currentRole.value).toBe('member');
  });

  it('still reaches the API when load() runs after an await, where useRuntimeConfig() throws', async () => {
    setTestRenderScope('server');
    setStubCookieRefsPerCall(false);
    useCookie('lt-auth-state').value = { authMode: 'cookie', user: { id: 'u1' } };
    answer(200, TENANTS);

    const tenant = useLtTenant();
    setStubRuntimeConfigThrows();
    await tenant.load();
    expect(fetchSpy.mock.calls[0]![0]).toBe('http://api:3000/tenants/mine');
  });
});

describe('useLtAuth().signOut()', () => {
  it('keeps the selected tenant for the same user, by id only, and forgets the loaded list', async () => {
    signedIn('u1');
    answer(200, TENANTS);
    const tenant = useLtTenant();
    await tenant.load();
    await tenant.select('t2');

    await useLtAuth().signOut();
    // Only the two ids stay on the device, no tenant name
    expect(storedSelection()).toEqual({ id: 't2', userId: 'u1' });

    // DEV-4444: signing in again works in the tenant selected before, not silently in the first one
    signedIn('u1');
    const again = useLtTenant();
    expect(again.tenants.value).toEqual([]);
    expect(again.currentTenantId.value).toBe('t2');
    expect(getLtTenantHeaderFor(`${API}/things`)).toEqual({ 'x-tenant-id': 't2' });
    await again.load();
    expect(again.currentTenantId.value).toBe('t2');
    expect(again.replacedTenant.value).toBeNull();
    expect(storedSelection()).toEqual({ id: 't2', name: 'Zwei', userId: 'u1' });
  });

  it('gives another account on the device nothing of the kept selection', async () => {
    signedIn('u1');
    storeSelection({ id: 't2', name: 'Zwei', userId: 'u1' });
    await useLtAuth().signOut();

    signedIn('u2');
    answer(200, TENANTS);
    const other = useLtTenant();
    expect(other.currentTenantId.value).toBeNull();
    expect(getLtTenantHeaderFor(`${API}/things`)).toEqual({});
    await other.load();
    // Its own first tenant, and no notice about a tenant it never had
    expect(other.currentTenantId.value).toBe('t1');
    expect(other.replacedTenant.value).toBeNull();
  });

  it('leaves the cookie alone when the tenant context is off', async () => {
    signedIn('u1');
    storeSelection({ id: 't1', userId: 'u1' });
    configure(false);

    await useLtAuth().signOut();
    expect(storedSelection()).toEqual({ id: 't1', userId: 'u1' });
  });
});
