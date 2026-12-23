/**
 * Two-factor codes by e-mail (nest-server 12.20.1, `betterAuth.twoFactor.otp`) through `useLtAuth()`.
 *
 * nest-server answers a sign-in that waits for the second factor with `requiresTwoFactor: true` and
 * `twoFactorMethods`, the factors THIS user can answer with: a user who set up an authenticator app
 * is named `totp` alone, and `send-otp` mails them nothing (unless `otp.offerToTotpUsers`). A 2FA
 * page that offered the e-mail code to everybody would have those users wait for a mail that never
 * comes. So the list reaches the page as `useLtAuth().twoFactorMethods`, shared between the login
 * page and the 2FA page, and `verifyOtp` finishes the sign-in exactly as `verifyTotp` does: the
 * session token of the answer is never stored, the JWT comes from `/iam/token`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearAllCookies } from './stubs/cookies';
import { resetStubReactiveStores, resetStubRuntimeConfig, setStubRuntimeConfig, useCookie, useState } from './stubs/imports';
import { serveLtJwt } from './stubs/jwt-api';

const SESSION_TOKEN = 'XqvQpZ8R2b1sD4fG6hJ7kL9mN0pQrStU';
const JWT = 'eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ1c2VyLTEifQ.c2lnbmF0dXJl';
const USER = { email: 'someone@test.com', id: 'user-1', name: 'Someone' };

const client = {
  signIn: { email: vi.fn() },
  signOut: vi.fn(async () => ({ data: { success: true }, error: null })),
  twoFactor: { enable: vi.fn(), sendOtp: vi.fn(), verifyBackupCode: vi.fn(), verifyOtp: vi.fn(), verifyTotp: vi.fn() },
};

vi.mock('../src/runtime/composables/use-lt-auth-client', () => ({
  useLtAuthClient: () => ({
    changePassword: () => {},
    passkey: {},
    signIn: client.signIn,
    signOut: client.signOut,
    signUp: { email: vi.fn() },
    twoFactor: client.twoFactor,
    useSession: () => ({ value: { data: null, isPending: false } }),
  }),
}));

let fetchSpy: ReturnType<typeof vi.fn>;

const tokenCookie = () => useCookie<string | null>('lt-jwt-token');
const tokenRequests = () => fetchSpy.mock.calls.filter(([url]) => new URL(String(url)).pathname === '/iam/token');
/** The answer nest-server gives a sign-in that waits for the second factor. */
const waiting = (extra: Record<string, unknown> = {}) => ({ data: { requiresTwoFactor: true, success: false, ...extra }, error: null });

beforeEach(() => {
  serveLtJwt();
  resetStubRuntimeConfig();
  resetStubReactiveStores();
  clearAllCookies();
  setStubRuntimeConfig({ public: { apiUrl: 'https://api.example.com', ltExtensions: { auth: { basePath: '/iam' } } } });
  fetchSpy = vi.fn(async (url: string) => {
    const path = new URL(url).pathname;
    return { json: async () => (path === '/iam/token' ? { token: JWT } : {}), ok: true, status: 200 };
  });
  globalThis.fetch = fetchSpy as unknown as typeof globalThis.fetch;
  for (const fn of [client.signIn.email, ...Object.values(client.twoFactor)]) fn.mockReset();
});

afterEach(() => {
  clearAllCookies();
  vi.restoreAllMocks();
});

async function auth() {
  const { useLtAuth } = await import('../src/runtime/composables/auth/use-lt-auth');
  return useLtAuth();
}

/** Features as an earlier `/features` answer left them, so the composable asks no new one. */
function answeredFeatures(features: Record<string, unknown>): void {
  useState('lt-auth-features').value = features;
  useState('lt-auth-features-fetched').value = true;
  useState('lt-auth-features-answered').value = true;
}

describe('useLtAuth().twoFactorMethods — what the sign-in waits for', () => {
  it.each([
    [['otp'], ['otp']],
    [['totp'], ['totp']],
    [['otp', 'totp'], ['otp', 'totp']],
  ])('takes %j from the sign-in answer', async (named, expected) => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: named }));
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    expect(lt.twoFactorMethods.value).toEqual(expected);
  });

  it('is shared: the 2FA page reads what the login page’s sign-in answered', async () => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: ['otp'] }));
    const loginPage = await auth();
    await loginPage.signIn.email({ email: USER.email, password: 'Secret123!' });

    const twoFactorPage = await auth();

    expect(twoFactorPage.twoFactorMethods.value).toEqual(['otp']);
  });

  it('reads the authenticator app alone from an API before 12.20.1, which names no methods', async () => {
    client.signIn.email.mockResolvedValue(waiting());
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    expect(lt.twoFactorMethods.value).toEqual(['totp']);
  });

  it('falls back to what /features offers when a newer API could not name them for this user', async () => {
    answeredFeatures({ twoFactor: true, twoFactorMethods: ['otp', 'totp'] });
    client.signIn.email.mockResolvedValue(waiting());
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    expect(lt.twoFactorMethods.value).toEqual(['otp', 'totp']);
  });

  it('takes Better-Auth’s own answer shape (twoFactorRedirect) too', async () => {
    client.signIn.email.mockResolvedValue({ data: { twoFactorMethods: ['otp'], twoFactorRedirect: true }, error: null });
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    expect(lt.twoFactorMethods.value).toEqual(['otp']);
  });

  it('takes the body itself, as with throw: true', async () => {
    client.signIn.email.mockResolvedValue({ requiresTwoFactor: true, twoFactorMethods: ['otp'] });
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' }, { throw: true });

    expect(lt.twoFactorMethods.value).toEqual(['otp']);
  });

  it('leaves out a factor it has no method for, and a name given twice', async () => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: ['sms', 'otp', 'otp', 42] }));
    const lt = await auth();

    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    expect(lt.twoFactorMethods.value).toEqual(['otp']);
  });

  it('is empty after a sign-in that did not wait, and after a refused one', async () => {
    const lt = await auth();
    client.signIn.email.mockResolvedValueOnce(waiting({ twoFactorMethods: ['otp'] }));
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    client.signIn.email.mockResolvedValueOnce({ data: { user: USER }, error: null });
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });
    expect(lt.twoFactorMethods.value).toEqual([]);

    client.signIn.email.mockResolvedValueOnce(waiting({ twoFactorMethods: ['otp'] }));
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });
    client.signIn.email.mockResolvedValueOnce({ data: null, error: { message: 'Invalid email or password', status: 401 } });
    await lt.signIn.email({ email: USER.email, password: 'wrong' });
    expect(lt.twoFactorMethods.value).toEqual([]);
  });

  it('keeps no list of an earlier attempt when the sign-in throws', async () => {
    const lt = await auth();
    client.signIn.email.mockResolvedValueOnce(waiting({ twoFactorMethods: ['otp'] }));
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    client.signIn.email.mockRejectedValueOnce(new Error('network down'));
    await expect(lt.signIn.email({ email: USER.email, password: 'Secret123!' })).rejects.toThrow('network down');

    expect(lt.twoFactorMethods.value).toEqual([]);
  });

  it('is empty after signOut()', async () => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: ['otp'] }));
    const lt = await auth();
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    await lt.signOut();

    expect(lt.twoFactorMethods.value).toEqual([]);
  });
});

describe('useLtAuth().twoFactor.verifyOtp — finishing the sign-in with the mailed code', () => {
  it('keeps the session token out of lt-jwt-token, signs in and fetches the JWT from /iam/token', async () => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: ['otp'] }));
    client.twoFactor.verifyOtp.mockResolvedValue({ data: { token: SESSION_TOKEN, user: USER }, error: null });
    const lt = await auth();
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    await lt.twoFactor.verifyOtp({ code: '123456', trustDevice: true });

    expect(client.twoFactor.verifyOtp).toHaveBeenCalledWith({ code: '123456', trustDevice: true }, undefined);
    expect(lt.user.value?.id).toBe('user-1');
    expect(tokenCookie().value).toBe(JWT);
    expect(tokenRequests()).toHaveLength(1);
    expect(lt.twoFactorMethods.value).toEqual([]);
  });

  it('takes a JWT the server already put into the body (JWT mode) as it is', async () => {
    client.twoFactor.verifyOtp.mockResolvedValue({ data: { token: JWT, user: USER }, error: null });
    const lt = await auth();

    await lt.twoFactor.verifyOtp({ code: '123456' });

    expect(lt.authMode.value).toBe('jwt');
    expect(tokenRequests()).toHaveLength(0);
  });

  it('signs nobody in on a wrong code, and keeps the list for the next try', async () => {
    client.signIn.email.mockResolvedValue(waiting({ twoFactorMethods: ['otp'] }));
    client.twoFactor.verifyOtp.mockResolvedValue({ data: null, error: { code: 'INVALID_CODE', status: 401 } });
    const lt = await auth();
    await lt.signIn.email({ email: USER.email, password: 'Secret123!' });

    const result = await lt.twoFactor.verifyOtp({ code: '000000' });

    expect(result).toMatchObject({ error: { code: 'INVALID_CODE' } });
    expect(lt.user.value).toBeNull();
    expect(tokenCookie().value).toBeNull();
    expect(lt.twoFactorMethods.value).toEqual(['otp']);
  });

  it('sendOtp goes to the client as it is', async () => {
    client.twoFactor.sendOtp.mockResolvedValue({ data: { status: true }, error: null });
    const lt = await auth();

    await expect(lt.twoFactor.sendOtp()).resolves.toEqual({ data: { status: true }, error: null });
    expect(client.twoFactor.sendOtp).toHaveBeenCalledTimes(1);
  });

  it('verifyTotp still finishes a sign-in as before', async () => {
    client.twoFactor.verifyTotp.mockResolvedValue({ data: { token: SESSION_TOKEN, user: USER }, error: null });
    const lt = await auth();

    await lt.twoFactor.verifyTotp({ code: '123456' });

    expect(lt.user.value?.id).toBe('user-1');
    expect(tokenCookie().value).toBe(JWT);
  });
});

describe('useLtAuth().twoFactor.enable — turning the e-mail code on', () => {
  it('stores the signed-in user with twoFactorEnabled once the server answers method otp, in the mode it had', async () => {
    client.twoFactor.enable.mockResolvedValue({ data: { method: 'otp' }, error: null });
    const lt = await auth();
    lt.jwtToken.value = JWT;
    lt.setUser(USER, 'jwt');

    await lt.twoFactor.enable({ method: 'otp', password: 'secret' });

    expect(client.twoFactor.enable).toHaveBeenCalledWith({ method: 'otp', password: 'secret' }, undefined);
    expect(lt.user.value?.twoFactorEnabled).toBe(true);
    expect(lt.is2FAEnabled.value).toBe(true);
    expect(lt.authMode.value).toBe('jwt');
  });

  it('hands the backup codes nest-server 12.20.1 creates to the page unchanged', async () => {
    const answer = { data: { backupCodes: ['a1b2c-3d4e5', 'f6g7h-8i9j0'], method: 'otp' }, error: null };
    client.twoFactor.enable.mockResolvedValue(answer);
    const lt = await auth();
    lt.setUser(USER, 'cookie');

    const result = await lt.twoFactor.enable({ method: 'otp', password: 'secret' });

    expect(result).toEqual(answer);
    expect(lt.user.value?.twoFactorEnabled).toBe(true);
  });

  it('changes nothing for the authenticator app, which is on only once verifyTotp confirms a code', async () => {
    client.twoFactor.enable.mockResolvedValue({ data: { backupCodes: ['a1b2c3'], method: 'totp', totpURI: 'otpauth://totp/x' }, error: null });
    const lt = await auth();
    lt.setUser(USER, 'cookie');

    await lt.twoFactor.enable({ password: 'secret' });

    expect(lt.user.value?.twoFactorEnabled).toBeUndefined();
  });

  it('changes nothing when the server refuses', async () => {
    client.twoFactor.enable.mockResolvedValue({ data: null, error: { code: 'OTP_NOT_CONFIGURED', status: 400 } });
    const lt = await auth();
    lt.setUser(USER, 'cookie');

    await lt.twoFactor.enable({ method: 'otp', password: 'secret' });

    expect(lt.user.value?.twoFactorEnabled).toBeUndefined();
  });

  it('marks nobody after a sign-out that came while the request was on its way, not even the next user', async () => {
    let answer!: (value: unknown) => void;
    client.twoFactor.enable.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const lt = await auth();
    lt.setUser(USER, 'cookie');

    const enabling = lt.twoFactor.enable({ method: 'otp', password: 'secret' });
    await lt.signOut();
    lt.setUser({ email: 'other@test.com', id: 'user-2' }, 'cookie');
    answer({ data: { method: 'otp' }, error: null });
    await enabling;

    expect(lt.user.value?.id).toBe('user-2');
    expect(lt.user.value?.twoFactorEnabled).toBeUndefined();
  });
});
