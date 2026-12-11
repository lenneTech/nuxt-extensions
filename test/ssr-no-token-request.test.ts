/**
 * No `/token` request during SSR (since 4.0.12).
 *
 * `useLtAuth().fetchWithAuth()` retries a 401 with a fresh JWT when the auth state claims a user.
 * During SSR that state comes from the `lt-auth-state` cookie of the request, which anybody can
 * forge, and up to 4.0.11 the retry then asked `<basePath>/token` from the app server. That request
 * carried no cookie (nothing forwards the visitor's cookies to it), so it never succeeded; it only
 * counted in Better Auth's rate-limit bucket per path, which every SSR request shares because they
 * all reach the API with the app server's address (README, "SSR requests reach the API with the app
 * server's address…").
 *
 * Two guards, as in ng-base (`recoverFrom401()` and `mintJwt()` return `null` on the server):
 * `createLtAuthFetchFor` passes a server-side 401 through, and `requestLtJwt()` refuses on the
 * server. Removing both turns the first case red; removing the second alone turns the last case red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearAllCookies } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRequestHeaders, resetStubRuntimeConfig, setStubCookieRefsPerCall, setStubRequestHeaders, setStubRuntimeConfig } from './stubs/imports';
import { resetTestRenderScope, setTestRenderScope } from './stubs/render-scope';
import { serveLtJwt } from './stubs/jwt-api';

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
/** JWT-shaped (three segments, header `eyJ`): anything else is refused before it is sent. */
const STORED_JWT = 'eyJhbGciOiJFZERTQSJ9.eyJleHBpcmVkIjp0cnVlfQ.ZXhwaXJlZA';

let fetchSpy: ReturnType<typeof vi.fn>;

/** The URLs the code under test fetched, in order. */
function fetchedUrls(): string[] {
  return fetchSpy.mock.calls.map((call) => String(call[0]));
}

beforeEach(() => {
  // The API hands out JWTs (`jwt: true` in /features); without it no JWT is requested (since 4.1.0)
  serveLtJwt();
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  resetStubRequestHeaders();
  clearAllCookies();
  setStubRuntimeConfig({ public: { apiUrl: API, ltExtensions: { auth: { basePath: '/iam' } } } });
  // Every route answers 401, `/token` included: had the retry run, it would show up as a second call
  fetchSpy = vi.fn(async () => ({ json: async () => ({}), ok: false, status: 401 }));
  globalThis.fetch = fetchSpy as unknown as typeof globalThis.fetch;
});

afterEach(() => {
  resetTestRenderScope();
  resetStubRequestHeaders();
  setStubCookieRefsPerCall(false);
  clearAllCookies();
  vi.restoreAllMocks();
});

describe('SSR: a 401 never leads to a /token request', () => {
  it.each(['cookie', 'jwt'] as const)('fetchWithAuth in %s mode returns the 401 and sends nothing else', async (authMode) => {
    setTestRenderScope('server');
    // The request claims a signed-in user; on the server that is all `isAuthenticated` can read
    setStubRequestHeaders({ cookie: `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode, user: { id: 'forged' } }))}` });
    if (authMode === 'jwt') {
      // A stored (expired) bearer, so the 401 is one a fresh token could have fixed in the browser
      setStubCookieRefsPerCall(true);
      document.cookie = `lt-jwt-token=${STORED_JWT}`;
    }
    const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
    const { fetchWithAuth, isAuthenticated } = useLtAuth();
    expect(isAuthenticated.value).toBe(true);
    fetchSpy.mockClear();

    const response = await fetchWithAuth(`${API}/orders`);

    expect(response.status).toBe(401);
    expect(fetchedUrls()).toEqual([`${API}/orders`]);
  });

  it('the same 401 in the browser still fetches a JWT once (the retry the server skips)', async () => {
    document.cookie = `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: { id: 'u1' } }))}`;
    const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
    const { fetchWithAuth } = useLtAuth();
    fetchSpy.mockClear();

    await fetchWithAuth(`${API}/orders`);

    expect(fetchedUrls()).toEqual([`${API}/orders`, `${API}/iam/token`]);
  });

  it('requestLtJwt answers null on the server without a request', async () => {
    setTestRenderScope('server');
    const { requestLtJwt } = await import('../src/runtime/lib/auth-state');

    await expect(requestLtJwt('/iam')).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
