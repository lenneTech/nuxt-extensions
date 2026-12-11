/**
 * `useLtAuth().signUp.email()` signs nobody in when the API requires email verification (since 4.0.10).
 *
 * With email verification on, nest-server revokes the session it just created and answers
 * `{ emailVerificationRequired: true, success: true, user }` without a token
 * (`CoreBetterAuthController.signUp`). Up to 4.0.9 the composable took the `user` in that answer as
 * a sign-in:
 * - it wrote the user into `lt-auth-state` for a session that no longer existed
 * - it fetched a JWT from `/iam/token`, which can only answer 401
 *
 * Measured in nuxt-base-starter 4.0.9 against nest-server 12.12.2: every sign-up logged
 * "Failed to load resource: 401". The starter's register page then called `clearUser()`; a project
 * that did not would have shown the user as signed in.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearAllCookies, readCookieValue } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRuntimeConfig, setStubRuntimeConfig } from './stubs/imports';
import { serveLtJwt } from './stubs/jwt-api';

const USER = { email: 'someone@test.com', emailVerified: false, id: 'user-1', name: 'Someone' };

/** What the Better Auth client's `signUp.email` returns: `{ data, error }`, or the body itself with `throw: true`. */
let signUpAnswer: unknown;

vi.mock('../src/runtime/composables/use-lt-auth-client', () => ({
  useLtAuthClient: () => ({
    changePassword: () => {},
    passkey: {},
    signIn: { email: async () => ({}) },
    signOut: async () => ({}),
    signUp: { email: async () => signUpAnswer },
    twoFactor: {},
    useSession: () => ({ value: { data: null, isPending: false } }),
  }),
}));

let fetchSpy: ReturnType<typeof vi.fn>;
const tokenRequests = () => fetchSpy.mock.calls.filter(([url]) => new URL(String(url)).pathname === '/iam/token');

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}

async function auth() {
  const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
  return useLtAuth();
}

beforeEach(() => {
  // The API hands out JWTs (`jwt: true` in /features); without it no JWT is requested (since 4.1.0)
  serveLtJwt();
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  clearAllCookies();
  setStubRuntimeConfig({ public: { apiUrl: 'https://api.example.com', ltExtensions: { auth: { basePath: '/iam' } } } });
  fetchSpy = vi.fn(async (input: string) => {
    const path = new URL(String(input)).pathname;
    if (path === '/iam/token') {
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

describe('useLtAuth().signUp.email() when the API requires email verification', () => {
  it('signs nobody in and asks no /iam/token', async () => {
    const answer = { data: { emailVerificationRequired: true, requiresTwoFactor: false, success: true, user: USER }, error: null };
    signUpAnswer = answer;
    const lt = await auth();

    expect(await lt.signUp.email({ email: USER.email, name: USER.name, password: 'secret-password' })).toBe(answer);
    await settle();

    expect(lt.user.value).toBeNull();
    expect(lt.isAuthenticated.value).toBe(false);
    expect(readCookieValue('lt-auth-state')).toBeUndefined();
    expect(tokenRequests()).toHaveLength(0);
  });

  it('does the same for the body itself (`throw: true`)', async () => {
    signUpAnswer = { emailVerificationRequired: true, success: true, user: USER };
    const lt = await auth();

    await lt.signUp.email({ email: USER.email, name: USER.name, password: 'secret-password' });
    await settle();

    expect(lt.user.value).toBeNull();
    expect(tokenRequests()).toHaveLength(0);
  });

  it('still signs in a sign-up the API answered with a session', async () => {
    signUpAnswer = { data: { success: true, user: { ...USER, emailVerified: true } }, error: null };
    const lt = await auth();

    await lt.signUp.email({ email: USER.email, name: USER.name, password: 'secret-password' });
    await settle();

    expect(lt.user.value?.id).toBe('user-1');
    expect(tokenRequests()).toHaveLength(1);
  });
});
