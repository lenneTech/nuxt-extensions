/**
 * The tenant header (`ltExtensions.tenant`): which requests carry it, and which never do.
 *
 * nest-server selects the tenant of a request by `X-Tenant-Id` (`multiTenancy.headerName`) and
 * validates it wherever it finds it. So the header must reach every API request in the browser
 * (`$fetch`, `ltAuthFetch`, TUS), and must stay away from
 *
 * - Better-Auth's own routes: with the default `skipTenantCheck: true` a header there is validated,
 *   and a tenant the user lost would fail `get-session` and `/token`, the session check itself;
 * - offline sync: the engine sends the tenant of the data's scope, a change made under one tenant
 *   must never go out under another;
 * - the endpoint that lists the tenants;
 * - every request during SSR: the server's module scope and `globalThis.$fetch` are shared by all
 *   requests Nitro serves at once;
 * - a session of anybody but the user who selected the tenant (an expired session deletes no cookie).
 */

import { $fetch as ofetch } from 'ofetch';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLtTusUpload } from '../src/runtime/composables/use-lt-tus-upload';
import {
  applyLtTenantHeader,
  getLtTenantHeaderFor,
  getLtTenantId,
  isLtTenantScopedUrl,
  ltAuthFetch,
  rememberLtClientRuntimeConfig,
  resetLtClientRuntimeConfig,
  resetLtWarnOnceState,
} from '../src/runtime/lib/auth-state';
import { hasLtTenantRole, resolveLtTenantOptions } from '../src/runtime/lib/tenant-options';
import tenantHeaderPlugin, { withLtTenantFetchInit } from '../src/runtime/plugins/tenant-header.client';
import { clearAllCookies } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRuntimeConfig, setStubRuntimeConfig, setStubRuntimeConfigThrows } from './stubs/imports';
import { resetTestRenderScope, setTestRenderScope } from './stubs/render-scope';

const created: Array<{ options: { endpoint?: string; headers?: Record<string, string> } }> = [];

vi.mock('tus-js-client', () => ({
  Upload: class {
    url = null;

    constructor(_file: File, options: { endpoint?: string; headers?: Record<string, string> }) {
      created.push({ options });
    }

    abort(): Promise<void> {
      return Promise.resolve();
    }

    findPreviousUploads(): Promise<never[]> {
      return Promise.resolve([]);
    }

    resumeFromPreviousUpload(): void {}

    start(): void {}
  },
}));

const API = 'https://api.example.com';

type ConfigureOptions = { apiProxy?: boolean; cookiePrefix?: string; sync?: boolean; tenant?: Parameters<typeof resolveLtTenantOptions>[0] };

function configure(options: ConfigureOptions = {}): { public: Record<string, any> } {
  const config = runtimeConfigFor(options);
  setStubRuntimeConfig(config);
  return config;
}

function runtimeConfigFor(options: ConfigureOptions = {}): { public: Record<string, any> } {
  const { apiProxy, cookiePrefix, sync = true, tenant = true } = options;
  return {
    public: {
      ...(apiProxy === undefined ? {} : { apiProxy }),
      apiUrl: API,
      ...(cookiePrefix ? { cookiePrefix } : {}),
      ltExtensions: {
        auth: { basePath: '/iam' },
        sync: { basePath: '/sync', enabled: sync },
        tenant: resolveLtTenantOptions(tenant),
      },
    },
  };
}

function signedIn(userId: string): void {
  document.cookie = `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: { email: 'someone@test.com', id: userId } }))}; path=/`;
}

function selected(tenantId: string, userId: string, cookieName = 'lt-tenant'): void {
  document.cookie = `${cookieName}=${encodeURIComponent(JSON.stringify({ id: tenantId, name: 'Eins', userId }))}; path=/`;
}

beforeEach(() => {
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  resetLtWarnOnceState();
  resetLtClientRuntimeConfig();
  clearAllCookies();
  created.length = 0;
});

afterEach(() => {
  resetTestRenderScope();
  clearAllCookies();
  vi.unstubAllGlobals();
});

describe('resolveLtTenantOptions', () => {
  it('is off without a configuration, and with false', () => {
    expect(resolveLtTenantOptions(undefined).enabled).toBe(false);
    expect(resolveLtTenantOptions(false).enabled).toBe(false);
    expect(resolveLtTenantOptions({ enabled: false }).enabled).toBe(false);
  });

  it("takes nest-server's defaults for true and for an object", () => {
    const expected = { cookieName: 'lt-tenant', enabled: true, headerName: 'x-tenant-id', mineEndpoint: '/tenants/mine', roleHierarchy: { manager: 2, member: 1, owner: 3 } };
    expect(resolveLtTenantOptions(true)).toEqual(expected);
    expect(resolveLtTenantOptions({})).toEqual(expected);
  });

  it('replaces the role hierarchy instead of merging the default into it', () => {
    expect(resolveLtTenantOptions({ roleHierarchy: { editor: 2, viewer: 1 } }).roleHierarchy).toEqual({ editor: 2, viewer: 1 });
  });

  it('normalises the header name and the endpoint, and falls back on an invalid header name', () => {
    const options = resolveLtTenantOptions({ headerName: ' X-Mandant ', mineEndpoint: 'me/tenants' });
    expect(options.headerName).toBe('x-mandant');
    expect(options.mineEndpoint).toBe('/me/tenants');
    expect(resolveLtTenantOptions({ headerName: 'x tenant' }).headerName).toBe('x-tenant-id');
  });
});

describe('hasLtTenantRole', () => {
  it('compares hierarchy roles by level, as nest-server does', () => {
    expect(hasLtTenantRole('owner', 'manager')).toBe(true);
    expect(hasLtTenantRole('manager', 'manager')).toBe(true);
    expect(hasLtTenantRole('member', 'manager')).toBe(false);
  });

  it('matches any other role exactly, and no role reaches nothing', () => {
    expect(hasLtTenantRole('billing', 'billing')).toBe(true);
    expect(hasLtTenantRole('owner', 'billing')).toBe(false);
    expect(hasLtTenantRole(null, 'member')).toBe(false);
    expect(hasLtTenantRole('', 'member')).toBe(false);
  });

  it('does not take keys of Object.prototype for roles', () => {
    expect(hasLtTenantRole('constructor', 'member')).toBe(false);
    expect(hasLtTenantRole('owner', 'toString')).toBe(false);
  });
});

describe('which requests carry the tenant header', () => {
  beforeEach(() => {
    configure();
    signedIn('u1');
    selected('t1', 'u1');
  });

  it('every API request of the signed-in user who selected the tenant', () => {
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({ 'x-tenant-id': 't1' });
    expect(getLtTenantHeaderFor(`${API}/files/upload?x=1`)).toEqual({ 'x-tenant-id': 't1' });
    expect(getLtTenantHeaderFor(`${API}/tenants/mine/invitations`)).toEqual({ 'x-tenant-id': 't1' });
  });

  it("never Better-Auth's own routes, offline sync or the tenant list", () => {
    expect(isLtTenantScopedUrl(`${API}/iam/get-session`)).toBe(false);
    expect(isLtTenantScopedUrl(`${API}/iam`)).toBe(false);
    expect(isLtTenantScopedUrl(`${API}/sync/pull`)).toBe(false);
    expect(isLtTenantScopedUrl(`${API}/tenants/mine`)).toBe(false);
    expect(isLtTenantScopedUrl(`${API}/tenants/mine?active=1`)).toBe(false);
  });

  it('a path that merely starts like an excluded one is still an API request', () => {
    expect(isLtTenantScopedUrl(`${API}/iamx`)).toBe(true);
    expect(isLtTenantScopedUrl(`${API}/synchronised`)).toBe(true);
  });

  it('the sync path when the app has no offline sync', () => {
    configure({ sync: false });
    expect(isLtTenantScopedUrl(`${API}/sync/pull`)).toBe(true);
  });

  it('never another origin', () => {
    expect(getLtTenantHeaderFor('https://elsewhere.example.com/offers')).toEqual({});
    expect(getLtTenantHeaderFor(`${API}.evil.example/offers`)).toEqual({});
  });

  it('never a selection another user made, and nothing without a signed-in user', () => {
    selected('t9', 'u2');
    expect(getLtTenantId()).toBeNull();
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});

    clearAllCookies();
    selected('t1', 'u1');
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});
  });

  it('nothing during SSR', () => {
    setTestRenderScope('server');
    expect(getLtTenantId()).toBeNull();
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});
  });

  it('nothing when the tenant context is off', () => {
    configure({ tenant: false });
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});
  });

  it('a malformed cookie counts as no selection', () => {
    clearAllCookies();
    signedIn('u1');
    document.cookie = `lt-tenant=${encodeURIComponent('{"id":"t1"}')}; path=/`;
    expect(getLtTenantId()).toBeNull();
    document.cookie = 'lt-tenant=%7Bnot-json; path=/';
    expect(getLtTenantId()).toBeNull();
  });

  it('reads <prefix>-tenant with NUXT_PUBLIC_COOKIE_PREFIX, like the auth cookies', () => {
    configure({ cookiePrefix: 'proj' });
    clearAllCookies();
    document.cookie = `proj-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: { id: 'u1' } }))}; path=/`;
    selected('t7', 'u1', 'proj-tenant');
    expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({ 'x-tenant-id': 't7' });
  });

  it('behind the dev proxy: the relative /api path, and the same path on the app origin', () => {
    configure({ apiProxy: true });
    expect(getLtTenantHeaderFor('/api/offers')).toEqual({ 'x-tenant-id': 't1' });
    expect(getLtTenantHeaderFor(`${globalThis.location.origin}/api/offers`)).toEqual({ 'x-tenant-id': 't1' });
    expect(getLtTenantHeaderFor('/api/iam/get-session')).toEqual({});
    expect(getLtTenantHeaderFor('/offers')).toEqual({});
  });

  it('never replaces a header the caller set, in any spelling', () => {
    const headers = new Headers({ 'X-Tenant-Id': 'chosen' });
    applyLtTenantHeader(`${API}/offers`, headers);
    expect(headers.get('x-tenant-id')).toBe('chosen');
  });
});

describe('fetch in the browser (tenant-header.client plugin)', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;

  /** The headers a `fetch` call sent, whatever form they came in. */
  function sentHeaders(call: unknown[]): Headers {
    const [input, init] = call as [unknown, RequestInit | undefined];
    return new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  }

  /** The plugin as Nuxt runs it in the browser, over a recording `fetch`. */
  function installPlugin(config: { public: Record<string, any> }): void {
    tenantHeaderPlugin({ $config: config } as never);
  }

  beforeEach(() => {
    signedIn('u1');
    selected('t1', 'u1');
    fetchSpy = vi.fn(async () => new Response('{}', { headers: { 'content-type': 'application/json' }, status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    delete (globalThis as Record<string, unknown>).__ltTenantHeaderWrapped;
  });

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__ltTenantHeaderWrapped;
  });

  it("reaches a $fetch instance created before the plugin ran (Nuxt 4's #build/fetch constant)", async () => {
    // Like Nuxt 4's `export const $fetch = … _$fetch.create({ baseURL })`: taken when the module
    // loads, long before any plugin. A wrapper on `globalThis.$fetch` would never see this one.
    const captured = ofetch.create({ baseURL: API });
    installPlugin(configure());

    await captured('/offers');
    await captured('/iam/get-session');
    expect(fetchSpy.mock.calls.map((call) => sentHeaders(call).get('x-tenant-id'))).toEqual(['t1', null]);
  });

  it('reaches a Request input, as the generated SDK (@hey-api/client-fetch) sends it, and keeps its headers', async () => {
    installPlugin(configure());
    await globalThis.fetch(new Request(`${API}/offers`, { headers: { accept: 'application/json' }, method: 'POST' }));

    const [input, init] = fetchSpy.mock.calls[0] as [Request, RequestInit];
    expect(input.method).toBe('POST');
    expect(new Headers(init.headers).get('accept')).toBe('application/json');
    expect(new Headers(init.headers).get('x-tenant-id')).toBe('t1');
  });

  it('leaves a call alone that the header does not belong on', async () => {
    installPlugin(configure());
    const init = { headers: { accept: 'text/html' } };
    await globalThis.fetch('https://elsewhere.example.com/x', init);
    await globalThis.fetch(`${API}/offers`, { headers: { 'X-Tenant-Id': 'chosen' } });

    expect((fetchSpy.mock.calls[0] as [string, RequestInit])[1]).toBe(init);
    expect(sentHeaders(fetchSpy.mock.calls[1]!).get('x-tenant-id')).toBe('chosen');
    expect(withLtTenantFetchInit({ not: 'a request' }, undefined)).toBeUndefined();
  });

  it('wraps fetch once, also when the plugin runs again (HMR)', async () => {
    installPlugin(configure());
    const wrapped = globalThis.fetch;
    installPlugin(configure());
    expect(globalThis.fetch).toBe(wrapped);

    await globalThis.fetch(`${API}/offers`);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('does not wrap anything on the server', () => {
    setTestRenderScope('server');
    installPlugin(configure());
    expect(globalThis.fetch).toBe(fetchSpy);
  });

  describe('where useRuntimeConfig() finds no app (the safety net)', () => {
    /**
     * In the browser Nuxt keeps its app as a singleton once the plugins ran, so this is rare (several
     * Nuxt apps on one page). Every reader's `catch` would read the throw (NUXT_E1001) as "tenant
     * context off" and send the request without the header; the config the plugin remembered
     * prevents that.
     */
    function outsideContext(options: ConfigureOptions = {}): void {
      installPlugin(configure(options));
      setStubRuntimeConfigThrows();
    }

    it('$fetch and ltAuthFetch still carry the tenant, from the config the plugin remembered', async () => {
      const captured = ofetch.create({ baseURL: API });
      outsideContext();

      await captured('/offers');
      await ltAuthFetch(`${API}/offers`);
      expect(fetchSpy.mock.calls.map((call) => sentHeaders(call).get('x-tenant-id'))).toEqual(['t1', 't1']);
    });

    it('the exclusions and the cookie prefix still apply', () => {
      clearAllCookies();
      document.cookie = `proj-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: { id: 'u1' } }))}; path=/`;
      selected('t7', 'u1', 'proj-tenant');
      outsideContext({ cookiePrefix: 'proj' });
      expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({ 'x-tenant-id': 't7' });
      expect(getLtTenantHeaderFor(`${API}/iam/get-session`)).toEqual({});
      expect(getLtTenantHeaderFor(`${API}/sync/pull`)).toEqual({});
    });

    it('nothing is remembered on the server, where the module scope is shared', () => {
      setTestRenderScope('server');
      rememberLtClientRuntimeConfig(runtimeConfigFor());
      resetTestRenderScope();
      setStubRuntimeConfigThrows();
      expect(getLtTenantHeaderFor(`${API}/offers`)).toEqual({});
    });
  });
});

describe('ltAuthFetch', () => {
  it('sends the tenant to the API and not to the auth routes', async () => {
    configure();
    signedIn('u1');
    selected('t1', 'u1');
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);

    await ltAuthFetch(`${API}/offers`);
    await ltAuthFetch(`${API}/iam/get-session`);
    await ltAuthFetch(`${API}/offers`, { headers: { 'x-tenant-id': 'explicit' } });

    const sent = fetchSpy.mock.calls.map((call) => new Headers((call as unknown as [string, RequestInit])[1].headers).get('x-tenant-id'));
    expect(sent).toEqual(['t1', null, 'explicit']);
  });
});

describe('TUS uploads', () => {
  beforeEach(() => {
    configure();
    signedIn('u1');
    selected('t1', 'u1');
  });

  async function headersOfUpload(options: Parameters<typeof useLtTusUpload>[0] = {}): Promise<Record<string, string> | undefined> {
    const { addFiles } = useLtTusUpload({ autoStart: false, ...options });
    await addFiles(new File(['a'], 'a.txt'));
    return created.at(-1)?.options.headers;
  }

  it('create the upload in the selected tenant', async () => {
    expect(await headersOfUpload()).toEqual({ 'x-tenant-id': 't1' });
    expect(await headersOfUpload({ headers: { 'X-Custom': '1' } })).toEqual({ 'X-Custom': '1', 'x-tenant-id': 't1' });
  });

  it("keep the caller's tenant header as the only one", async () => {
    expect(await headersOfUpload({ headers: { 'X-Tenant-Id': 'chosen' } })).toEqual({ 'X-Tenant-Id': 'chosen' });
  });

  it('send nothing extra to an endpoint off the API', async () => {
    expect(await headersOfUpload({ endpoint: 'https://uploads.example.com/files' })).toBeUndefined();
  });
});
