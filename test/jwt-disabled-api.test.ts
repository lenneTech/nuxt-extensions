/**
 * A JWT only from an API that hands one out (`jwt: true`, since 4.1.0).
 *
 * The lt stack signs in through the httpOnly session cookie; a JWT is the API's opt-in
 * (`betterAuth.jwt` in nest-server, reported as `jwt` in `GET /iam/features`). `requestLtJwt()`, the
 * one place a JWT is fetched, asks `/iam/token` only after the features said `jwt: true`, and waits
 * for features still on their way, because at app start `validateSession()` asks for the JWT while
 * they are. A missing flag, a failed features request or no features at all mean no JWT; with no
 * features request in the tab it asks `/iam/features` itself, once, and again after a failed one.
 *
 * Up to 4.0.3 a cookie-only API got a `/token` request after every sign-in, session check and 401;
 * up to 4.0.12 everything but `jwt: false` still asked, and a broken `/token` went unnoticed. An API
 * that reports `jwt: false` also ends a JWT mode stored before it switched JWTs off.
 */

import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

import {
  ltAuthFetch,
  noteLtJwtServedBy,
  requestLtJwt,
  resetLtJwtServedState,
  resetLtWarnOnceState,
  setLtJwtToken,
} from '../src/runtime/lib/auth-state';
import { clearAllCookies, readCookieValue } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRuntimeConfig, setStubCookieRefsPerCall, setStubRuntimeConfig, useCookie } from './stubs/imports';
import { resetTestRenderScope, setTestRenderScope } from './stubs/render-scope';

const API = 'https://api.example.com';
const JWT = 'eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ1c2VyLTEifQ.c2lnbmF0dXJl';
const USER = { email: 'someone@test.com', id: 'user-1', name: 'Someone' };

const signInEmail = vi.fn();
const social = vi.fn();

vi.mock('../src/runtime/composables/use-lt-auth-client', () => ({
  useLtAuthClient: () => ({
    changePassword: () => {},
    passkey: {},
    signIn: { email: signInEmail, social },
    signOut: async () => ({}),
    signUp: { email: vi.fn() },
    twoFactor: { verifyBackupCode: vi.fn(), verifyTotp: vi.fn() },
    useSession: () => ({ value: { data: null, isPending: false } }),
  }),
}));

let fetchSpy: Mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;
let featuresSpy: Mock<() => Promise<unknown>>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status });
}

const requestsTo = (path: string) => fetchSpy.mock.calls.filter(([url]) => new URL(String(url)).pathname === path);
const tokenRequests = () => requestsTo('/iam/token');

/** What `GET /iam/features` answers (`$fetch`, as the composable reads it). */
function features(answer: () => Promise<unknown>): void {
  featuresSpy.mockImplementation(answer);
}

/** Lets the fire-and-forget JWT requests of the composable run to their end. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function auth() {
  const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
  return useLtAuth();
}

beforeEach(() => {
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  clearAllCookies();
  setStubRuntimeConfig({ public: { apiUrl: API, ltExtensions: { auth: { basePath: '/iam' } } } });
  // The API: `/iam/token` mints a JWT, every other route answers 401.
  fetchSpy = vi.fn(async (input: RequestInfo | URL) => (new URL(String(input)).pathname === '/iam/token' ? json(200, { token: JWT }) : json(401, {})));
  globalThis.fetch = fetchSpy as unknown as typeof globalThis.fetch;
  featuresSpy = vi.fn(async () => ({}));
  (globalThis as Record<string, unknown>).$fetch = featuresSpy;
  // Module scope survives the tests of this file: start from "nobody said anything about JWT".
  resetLtJwtServedState();
  resetLtWarnOnceState();
  signInEmail.mockReset();
  social.mockReset();
});

afterEach(() => {
  clearAllCookies();
  resetTestRenderScope();
  delete (globalThis as Record<string, unknown>).$fetch;
  vi.restoreAllMocks();
});

describe('an API that reports jwt: false in /iam/features', () => {
  it('gets no /token request after an email sign-in, and the user stays on the cookie session', async () => {
    features(async () => ({ jwt: false, passkey: true }));
    signInEmail.mockResolvedValue({ data: { user: USER } });
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'secret-password' });
    await settle();

    expect(tokenRequests()).toHaveLength(0);
    expect(lt.user.value?.id).toBe('user-1');
    expect(lt.authMode.value).toBe('cookie');
  });

  it('gets no /token request when a forwarded sign-in (ID token, 2FA) completes', async () => {
    features(async () => ({ jwt: false }));
    social.mockResolvedValue({ data: { redirect: false, user: USER }, error: null });
    const lt = await auth();

    await lt.signIn.social({ idToken: { token: 'provider-id-token' }, provider: 'microsoft' });

    expect(tokenRequests()).toHaveLength(0);
    expect(lt.isAuthenticated.value).toBe(true);
    expect(lt.authMode.value).toBe('cookie');
  });

  it('waits for features still on their way instead of racing them (the JWT request at app start)', async () => {
    let answerFeatures: (value: unknown) => void = () => {};
    features(() => new Promise((resolve) => (answerFeatures = resolve)));
    const lt = await auth();

    const switching = lt.switchToJwtMode();
    await settle();
    expect(tokenRequests()).toHaveLength(0);

    answerFeatures({ jwt: false });

    expect(await switching).toBe(false);
    expect(tokenRequests()).toHaveLength(0);
  });

  it('passes a 401 to the caller without asking /token, in ltAuthFetch and in fetchWithAuth', async () => {
    features(async () => ({ jwt: false }));
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    await lt.fetchFeatures();

    const viaLib = await ltAuthFetch(`${API}/measures`, { method: 'GET' });
    const viaComposable = await lt.fetchWithAuth(`${API}/measures`, { method: 'GET' });

    expect(viaLib.status).toBe(401);
    expect(viaComposable.status).toBe(401);
    // Each sent once: no retry, since there is no JWT to retry with
    expect(requestsTo('/measures')).toHaveLength(2);
    expect(tokenRequests()).toHaveLength(0);
  });

  it('keeps an earlier jwt: false when a later features request fails', async () => {
    features(async () => ({ jwt: false }));
    const lt = await auth();
    await lt.fetchFeatures();
    features(async () => {
      throw new Error('offline');
    });
    await lt.fetchFeatures();

    expect(await lt.switchToJwtMode()).toBe(false);
    expect(tokenRequests()).toHaveLength(0);
  });

  it('takes the flag from features an SSR render fetched, which the client does not fetch again', async () => {
    // What nuxt-base-starter's register page does: `await fetchFeatures()` during SSR, so the
    // features and `lt-auth-features-fetched` reach the client in the payload.
    features(async () => ({ jwt: false, signUpChecks: true }));
    setTestRenderScope('server');
    await (await auth()).fetchFeatures();
    resetTestRenderScope();
    featuresSpy.mockClear();
    signInEmail.mockResolvedValue({ data: { user: USER } });

    const lt = await auth();
    await lt.signIn.email({ email: USER.email, password: 'secret-password' });
    await settle();

    expect(featuresSpy).not.toHaveBeenCalled();
    expect(tokenRequests()).toHaveLength(0);
    expect(lt.user.value?.id).toBe('user-1');
  });

  it('a second useLtAuth() call does not replace features still on their way with the empty state', async () => {
    let answerFeatures: (value: unknown) => void = () => {};
    features(() => new Promise((resolve) => (answerFeatures = resolve)));
    const first = await auth();
    // `lt-auth-features-fetched` is already true here, the features state still empty
    await auth();

    const switching = first.switchToJwtMode();
    answerFeatures({ jwt: false });

    expect(await switching).toBe(false);
    expect(tokenRequests()).toHaveLength(0);
  });
});

const noJwt: Array<[string, () => Promise<unknown>]> = [
  ['no jwt flag (an API before nest-server 11.13.0)', async () => ({ passkey: true })],
  [
    'a failed request',
    async () => {
      throw new Error('offline');
    },
  ],
];

describe('the JWT is fetched only when the API reports jwt: true (since 4.1.0)', () => {
  it('fetches it when /iam/features answers jwt: true', async () => {
    features(async () => ({ jwt: true }));
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    await lt.fetchFeatures();

    expect(await lt.switchToJwtMode()).toBe(true);
    expect(tokenRequests()).toHaveLength(1);
    expect(lt.jwtToken.value).toBe(JWT);
  });

  it.each(noJwt)('asks nothing when /iam/features answers with %s', async (_label, answer) => {
    features(answer);
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    await lt.fetchFeatures();

    expect(await lt.switchToJwtMode()).toBe(false);
    expect(tokenRequests()).toHaveLength(0);
    expect(lt.authMode.value).toBe('cookie');
  });

  it('asks /iam/features itself, once, when no features request ran in the tab (ltAuthFetch without useLtAuth)', async () => {
    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === '/iam/features') return json(200, { jwt: true });
      return path === '/iam/token' ? json(200, { token: JWT }) : json(401, {});
    });

    expect(await requestLtJwt()).toBe(JWT);
    expect(await requestLtJwt()).toBe(JWT);
    expect(requestsTo('/iam/features')).toHaveLength(1);
    expect(tokenRequests()).toHaveLength(2);
  });

  it('asks no /token when its own /iam/features request fails', async () => {
    // Every route but /iam/token answers 401 here, /iam/features included
    expect(await requestLtJwt()).toBeNull();
    expect(requestsTo('/iam/features')).toHaveLength(1);
    expect(tokenRequests()).toHaveLength(0);
  });

  it('asks /iam/features again after its own request failed, and fetches the JWT once it says jwt: true', async () => {
    let featuresUp = false;
    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === '/iam/features') return featuresUp ? json(200, { jwt: true }) : json(502, {});
      return path === '/iam/token' ? json(200, { token: JWT }) : json(401, {});
    });

    expect(await requestLtJwt()).toBeNull();
    featuresUp = true;

    expect(await requestLtJwt()).toBe(JWT);
    expect(requestsTo('/iam/features')).toHaveLength(2);
    expect(tokenRequests()).toHaveLength(1);
  });

  it('asks again after a failed fetchFeatures(), so a stored JWT is still renewed after a 401', async () => {
    features(async () => {
      throw new Error('502 during a deploy');
    });
    const lt = await auth();
    lt.jwtToken.value = JWT;
    lt.setUser(USER, 'jwt');
    await lt.fetchFeatures();
    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === '/iam/features') return json(200, { jwt: true });
      return path === '/iam/token' ? json(200, { token: JWT }) : json(401, {});
    });

    expect(await requestLtJwt()).toBe(JWT);
    expect(requestsTo('/iam/features')).toHaveLength(1);
  });

  it('keeps what an earlier answer said when a later features request fails', async () => {
    noteLtJwtServedBy(Promise.resolve({ jwt: true }));
    noteLtJwtServedBy(Promise.reject(new Error('offline')));

    expect(await requestLtJwt()).toBe(JWT);
    expect(requestsTo('/iam/features')).toHaveLength(0);
    expect(tokenRequests()).toHaveLength(1);
  });
});

describe('a JWT stored before the API switched JWTs off (jwt: false)', () => {
  it('is deleted, and the signed-in user goes on on the session cookie', async () => {
    features(async () => ({ jwt: true }));
    const lt = await auth();
    lt.jwtToken.value = JWT;
    lt.setUser(USER, 'jwt');
    // The browser's copy, as Nuxt's useCookie writes it (the stub keeps the ref only)
    setLtJwtToken(JWT);
    expect(lt.authMode.value).toBe('jwt');
    expect(readCookieValue('lt-jwt-token')).toContain(JWT);

    features(async () => ({ jwt: false }));
    await lt.fetchFeatures();

    expect(lt.jwtToken.value).toBeNull();
    expect(lt.authMode.value).toBe('cookie');
    expect(lt.user.value?.id).toBe('user-1');
    // An expired cookie: absent in a browser, an empty `lt-jwt-token=` in happy-dom (stubs/cookies.ts)
    expect(readCookieValue('lt-jwt-token') ?? '').toBe('');
  });

  it('is deleted on features an SSR render fetched, too', async () => {
    features(async () => ({ jwt: false }));
    setTestRenderScope('server');
    await (await auth()).fetchFeatures();
    resetTestRenderScope();
    // The browser still holds the JWT mode of an earlier visit
    useCookie('lt-jwt-token').value = JWT;
    useCookie('lt-auth-state').value = { authMode: 'jwt', user: USER };

    const lt = await auth();

    expect(lt.jwtToken.value).toBeNull();
    expect(lt.authMode.value).toBe('cookie');
    expect(lt.user.value?.id).toBe('user-1');
  });

  it('is kept while the flag is unknown (a failed features request deletes nothing)', async () => {
    const lt = await auth();
    lt.jwtToken.value = JWT;
    lt.setUser(USER, 'jwt');
    features(async () => {
      throw new Error('offline');
    });
    await lt.fetchFeatures();

    expect(lt.jwtToken.value).toBe(JWT);
    expect(lt.authMode.value).toBe('jwt');
  });
  it('is not put back for a user who signed out while the features answer was on its way', async () => {
    // Nuxt gives every useCookie() call its own ref and brings the others up to date a task later
    setStubCookieRefsPerCall(true);
    setLtJwtToken(JWT);
    document.cookie = `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'jwt', user: USER }))}; path=/`;
    let answer!: (features: unknown) => void;
    features(() => new Promise((resolve) => (answer = resolve)));

    await auth(); // the app start: asks /features
    const other = await auth(); // the sign-out button's instance
    await other.signOut();
    answer({ jwt: false });
    await settle();

    expect(readCookieValue('lt-auth-state') ?? '').not.toContain('user-1');
  });
});

describe('a features request that failed at app start', () => {
  it('is asked again by the next useLtAuth() call, and an answer jwt: true then opens JWT renewal', async () => {
    featuresSpy.mockRejectedValueOnce(new Error('502 during a deploy')).mockResolvedValue({ jwt: true });
    await auth();
    await settle();

    await auth(); // a page or middleware after the failure
    await settle();

    expect(featuresSpy).toHaveBeenCalledTimes(2);
    expect(await requestLtJwt()).toBe(JWT);
    expect(tokenRequests()).toHaveLength(1);
  });

  it('counts a 200 that is no object (an HTML page from a wrong API URL or a proxy) as failed', async () => {
    featuresSpy.mockResolvedValueOnce('<!doctype html><title>App</title>').mockResolvedValue({ jwt: true });
    const lt = await auth();
    await settle();

    expect(lt.features.value).toEqual({});
    await auth(); // a page or middleware after it: asks again
    await settle();

    expect(featuresSpy).toHaveBeenCalledTimes(2);
    expect(lt.features.value).toEqual({ jwt: true });
  });

  it('is not taken for an answer: the JWT request asks /features itself', async () => {
    featuresSpy.mockRejectedValue(new Error('502 during a deploy'));
    await auth();
    await settle();
    await auth();
    await settle();
    // /features answers again; the $fetch of the composable is still failing in this test
    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === '/iam/features') return json(200, { jwt: true });
      return path === '/iam/token' ? json(200, { token: JWT }) : json(401, {});
    });

    expect(await requestLtJwt()).toBe(JWT);
  });
});

describe('a broken /token on an API that reports jwt: true', () => {
  const answers: Array<[string, () => Response]> = [
    ['answers 500', () => json(500, {})],
    ['answers 404', () => json(404, {})],
    ['answers 200 without a JWT', () => json(200, { token: null })],
  ];

  it.each(answers)('warns once when it %s', async (_label, answer) => {
    noteLtJwtServedBy(Promise.resolve({ jwt: true }));
    fetchSpy.mockImplementation(async () => answer());
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await requestLtJwt()).toBeNull();
    expect(await requestLtJwt()).toBeNull();

    const tokenWarnings = warn.mock.calls.filter(([message]) => String(message).includes('GET /token'));
    expect(tokenWarnings).toHaveLength(1);
  });

  it('warns when /token cannot be reached at all', async () => {
    noteLtJwtServedBy(Promise.resolve({ jwt: true }));
    fetchSpy.mockImplementation(async () => {
      throw new TypeError('Failed to fetch');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await requestLtJwt()).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('GET /token'))).toHaveLength(1);
  });

  it.each([401, 403])('stays silent on %i: the session is simply gone', async (status) => {
    noteLtJwtServedBy(Promise.resolve({ jwt: true }));
    fetchSpy.mockImplementation(async () => json(status, {}));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await requestLtJwt()).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('GET /token'))).toHaveLength(0);
  });
});

describe('on the server (since 4.0.12)', () => {
  // Up to 4.0.11 the server still asked `/token` here, ignoring the note (the module scope is
  // shared across requests, so it holds no answer for this one). Since 4.0.12 the server asks
  // nothing at all: that request carried no cookie and never succeeded (ssr-no-token-request.test.ts).
  it('asks nothing, whatever the shared module scope noted', async () => {
    setTestRenderScope('server');
    noteLtJwtServedBy(Promise.resolve({ jwt: true }));

    expect(await requestLtJwt()).toBeNull();
    expect(tokenRequests()).toHaveLength(0);
  });
});
