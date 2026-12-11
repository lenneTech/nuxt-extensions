/**
 * Work started before a sign-out writes nothing after it (since 4.0.9).
 *
 * `validateSession()` waits for get-session, and a JWT is fetched in the background after every
 * session check and sign-in. Both can finish after the user signed out. Up to 4.0.8 the late
 * get-session answer went through `setUser()` and wrote name and e-mail back into `lt-auth-state`:
 * the page showed the user signed in again, and a guest guard sent the login page to the app. A
 * late JWT was stored with JWT mode, a token of the session that had just ended. ng-base-starter
 * reproduced the first case in the browser against ng-base 22.1.5 (get-session held until after the
 * sign-out); this module had the same order.
 *
 * `clearLtAuthCookies()` counts the sign-outs (`getLtSignOutEpoch()`); `validateSession()` and
 * `requestLtJwt()` compare the count they started with. A sign-in after the sign-out starts anew
 * and is not blocked.
 */

import { reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearLtAuthCookies, isLtSignedOutAtValidation, ltAuthFetch, setLtSignedOutAtValidation } from '../src/runtime/lib/auth-state';
import { clearAllCookies, readCookieValue } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRuntimeConfig, setStubRuntimeConfig, useCookie } from './stubs/imports';
import { serveLtJwt } from './stubs/jwt-api';

const API = 'https://api.example.com';
const JWT = 'eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ1c2VyLTEifQ.c2lnbmF0dXJl';
const USER = { email: 'someone@test.com', id: 'user-1', name: 'Someone' };

let session: { data: { user: Record<string, unknown> } | null; error?: unknown; isPending: boolean };

vi.mock('../src/runtime/composables/use-lt-auth-client', () => ({
  useLtAuthClient: () => ({
    changePassword: () => {},
    passkey: {},
    signIn: { email: async () => ({}) },
    signOut: async () => ({}),
    signUp: { email: async () => ({}) },
    twoFactor: {},
    useSession: () => ({ value: session }),
  }),
}));

/** Requests that wait until the test lets them answer, by path. */
const held = new Map<string, () => void>();
let holdPaths: Set<string>;
let fetchSpy: ReturnType<typeof vi.fn>;

/** The stored auth mode. `adoptJwt()` writes it through `useCookie`, which in Nuxt reaches document.cookie; the stub does not. */
const storedMode = () => useCookie<{ authMode?: string } | null>('lt-auth-state').value?.authMode;

const requestsTo = (path: string) => fetchSpy.mock.calls.filter(([url]) => new URL(String(url)).pathname === path);

/** Lets pending promise chains settle. */
async function settle(): Promise<void> {
  for (let i = 0; i < 8; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Answers the held request to `path`. */
async function release(path: string): Promise<void> {
  await settle();
  const answer = held.get(path);
  expect(answer, `a request to ${path} is waiting`).toBeTypeOf('function');
  held.delete(path);
  answer!();
  await settle();
}

beforeEach(() => {
  // The API hands out JWTs (`jwt: true` in /features); without it no JWT is requested (since 4.1.0)
  serveLtJwt();
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  clearAllCookies();
  setLtSignedOutAtValidation(false);
  setStubRuntimeConfig({ public: { apiUrl: API, ltExtensions: { auth: { basePath: '/iam' } } } });
  session = reactive({ data: { user: USER }, isPending: false });
  holdPaths = new Set();
  held.clear();
  fetchSpy = vi.fn(async (input: string) => {
    const path = new URL(String(input)).pathname;
    if (holdPaths.has(path)) {
      await new Promise<void>((resolve) => held.set(path, resolve));
    }
    if (path === '/iam/token') {
      return new Response(JSON.stringify({ token: JWT }), { status: 200 });
    }
    if (path === '/iam/get-session') {
      return new Response('null', { status: 200 });
    }
    if (path === '/things') {
      return new Response('{}', { status: 401 });
    }
    return new Response('{}', { status: 200 });
  });
  globalThis.fetch = fetchSpy as unknown as typeof globalThis.fetch;
});

afterEach(() => {
  clearAllCookies();
  vi.restoreAllMocks();
});

async function auth() {
  const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
  return useLtAuth();
}

describe('a sign-out while validateSession() waits', () => {
  it('drops a get-session answer that arrives after the sign-out', async () => {
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    session.data = null;
    session.isPending = true;

    const validated = lt.validateSession();
    await lt.signOut();
    // The answer of the request that started while the session was alive
    session.data = { user: USER };
    session.isPending = false;

    expect(await validated).toBe(false);
    await settle();
    expect(lt.user.value).toBeNull();
    expect(readCookieValue('lt-auth-state')).toBeUndefined();
    expect(requestsTo('/iam/token')).toHaveLength(0);
  });

  it('drops the confirming probe after a sign-out, and does not note a sign-out of its own', async () => {
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    session.data = null;
    holdPaths.add('/iam/get-session');

    const validated = lt.validateSession();
    await settle();
    await lt.signOut();
    await release('/iam/get-session');

    expect(await validated).toBe(false);
    // The explicit sign-out is not the page-load sign-out the 401 interceptor reacts to
    expect(isLtSignedOutAtValidation()).toBe(false);
  });
});

describe('a JWT that arrives after the sign-out', () => {
  it('is not stored by useLtAuth()', async () => {
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    holdPaths.add('/iam/token');

    expect(await lt.validateSession()).toBe(true);
    await settle();
    await lt.signOut();
    await release('/iam/token');

    expect(lt.jwtToken.value).toBeNull();
    expect(storedMode()).toBe('cookie');
    expect(readCookieValue('lt-jwt-token')).toBeUndefined();
  });

  it('is not adopted by ltAuthFetch after a 401, which hands the 401 back without a retry', async () => {
    document.cookie = `lt-auth-state=${encodeURIComponent(JSON.stringify({ authMode: 'cookie', user: USER }))}; path=/`;
    holdPaths.add('/iam/token');

    const pending = ltAuthFetch(`${API}/things`);
    await settle();
    clearLtAuthCookies();
    await release('/iam/token');

    expect((await pending).status).toBe(401);
    expect(requestsTo('/things')).toHaveLength(1);
    expect(readCookieValue('lt-jwt-token')).toBeUndefined();
  });
});

describe('a sign-in after the sign-out', () => {
  it('is validated and gets its JWT as before', async () => {
    const lt = await auth();
    lt.setUser(USER, 'cookie');
    await lt.signOut();

    lt.setUser(USER, 'cookie');
    expect(await lt.validateSession()).toBe(true);
    await settle();

    expect(lt.user.value?.id).toBe('user-1');
    expect(lt.jwtToken.value).toBe(JWT);
    expect(storedMode()).toBe('jwt');
  });
});
