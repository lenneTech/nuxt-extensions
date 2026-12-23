import type { ComputedRef, Ref } from 'vue';

// =============================================================================
// User & Session Types
// =============================================================================

/**
 * User type for Better Auth session
 * Compatible with @lenne.tech/nest-server IAM module
 */
export interface LtUser {
  banExpires?: Date;
  banned?: boolean;
  banReason?: string;
  email: string;
  emailVerified?: boolean;
  id: string;
  /**
   * Stored as `string | undefined`, never `null` — see {@link LtUserInput}, which is what
   * `setUser` accepts. Reading code therefore has one empty case to handle, not two.
   *
   * An inline image (a `data:` URL, as Better-Auth's Microsoft provider stores the profile photo)
   * is never stored, because it would push the `lt-auth-state` cookie past the browser's limit, so
   * it reads as `undefined` here. Read the photo from the session answer
   * (`GET <basePath>/get-session`) where an avatar needs it; an `http(s)` URL or a path is kept.
   */
  image?: string;
  name?: string;
  /** Single-role shape (Better-Auth admin plugin). See also {@link LtUser.roles}. */
  role?: string;
  /**
   * Multi-role shape, and the canonical home for this fact: `@lenne.tech/nest-server`
   * registers `roles` as a core Better-Auth additionalField (`type: 'string[]'`,
   * `defaultValue: []`), so its users carry `roles: ['admin']` and usually NO
   * singular `role`.
   *
   * NOT a source of authorization truth: this lives in the non-httpOnly
   * `lt-auth-state` cookie and is therefore client-writable. It is kept
   * fail-closed on session merge (see `AUTHZ_KEYS` in `use-lt-auth.ts`) so a
   * backend downgrade is never masked by a stale value — that is a *staleness*
   * guarantee, not a security guarantee. `isAdmin` reads it for UI gating;
   * authorization is enforced server-side (`@Restricted(RoleEnum.ADMIN)`).
   */
  roles?: string[];
  twoFactorEnabled?: boolean;
}

/**
 * What {@link UseLtAuthReturn.setUser} accepts: an {@link LtUser} whose `image` may also be
 * `null`.
 *
 * Better Auth's session user declares `image?: string | null | undefined`
 * (`@better-auth/core`), so handing `getSession().data.user` straight to `setUser` did not
 * type-check — the two sides mean the same thing by "no picture" and write it differently.
 * Every consumer combining them wrote the same normalising line, and this package's own call
 * sites hid it behind `as LtUser`, which is why it went unnoticed until 1.17.0 exposed
 * `getSession()` and gave that path a real type.
 *
 * `setUser` normalises `null` to `undefined` on the way in, so the stored user and every
 * reader keep the single empty case. Widening `LtUser.image` itself would have done the
 * opposite: pushed a second empty value onto everyone who only READS it.
 *
 * An `image` that is a `data:` URL is stored as `undefined` as well (see {@link LtUser.image}).
 */
export type LtUserInput = Omit<LtUser, 'image'> & { image?: null | string };

/**
 * Authentication mode for Cookie/JWT dual-mode authentication
 * - 'cookie': Primary mode using HttpOnly session cookies (more secure)
 * - 'jwt': Fallback mode using JWT tokens in Authorization header
 */
export type LtAuthMode = 'cookie' | 'jwt';

/**
 * Stored auth state (persisted in cookie for SSR compatibility)
 */
export interface LtAuthState {
  authMode: LtAuthMode;
  user: LtUser | null;
}

// =============================================================================
// Auth Client Configuration
// =============================================================================

/**
 * Configuration options for the auth client factory
 * All options have sensible defaults for nest-server compatibility
 */
export interface LtAuthClientConfig {
  /** API base URL (default: `''` — empty means requests use the current app origin; production passes an explicit URL from `NUXT_PUBLIC_API_URL`. No implicit `localhost` fallback) */
  baseURL?: string;
  /** Auth API base path (default: '/iam' - must match nest-server betterAuth.basePath) */
  basePath?: string;
  /** Register Better-Auth's admin client plugin (default: false; nest-server serves no admin routes) */
  enableAdmin?: boolean;
  /** Enable passkey plugin (default: true) */
  enablePasskey?: boolean;
  /** Enable 2FA plugin (default: true) */
  enableTwoFactor?: boolean;
  /** 2FA redirect path (default: '/auth/2fa') */
  twoFactorRedirectPath?: string;
  /** Additional Better Auth client plugins (e.g., organizationClient, magicLinkClient) */
  plugins?: unknown[];
}

/**
 * Normalized response type for Better-Auth operations
 * The Vue client returns complex union types - this provides a consistent interface
 *
 * @deprecated No function of this module returns or accepts it. Its `data.token` invites
 * storing whatever token an answer carries, and Better-Auth's 2FA answer carries the session
 * token there, which application code must never hold. Type the result of the method you
 * call instead. Removed in the next major version.
 */
export interface LtAuthResponse {
  data?: null | {
    redirect?: boolean;
    token?: null | string;
    url?: string;
    user?: LtUser;
  };
  error?: null | {
    code?: string;
    message?: string;
    status?: number;
  };
}

/**
 * Result of passkey authentication
 */
export interface LtPasskeyAuthResult {
  error?: string;
  // No `session`: it carried Better-Auth's session token, the value the API keeps in the httpOnly
  // cookie, and handing it to application code is how it ended up in a readable cookie.
  success: boolean;
  user?: LtUser;
}

/**
 * Result of passkey registration
 */
export interface LtPasskeyRegisterResult {
  error?: string;
  passkey?: unknown;
  success: boolean;
}

// =============================================================================
// Auth Composable Return Type
// =============================================================================

/**
 * Return type for useLtAuth composable
 */
/**
 * Accepts any caller-supplied shape while refusing a stray plaintext credential field.
 *
 * WHY A GENERIC AND NOT `& Record<string, unknown>`
 *
 * TypeScript gives a `type` alias an implicit index signature and an `interface` deliberately none
 * (declaration merging could add anything later). So an intersection with `Record<string, unknown>`
 * REJECTS an interface-typed variable — and `app/interfaces/*.interface.ts` plus `Ref<Form>.value`
 * are the dominant shapes in this stack. That is how 1.15.0 broke consuming projects; the same
 * mistake in a different costume is not worth repeating.
 *
 * A generic parameter carries every shape and keeps the excess-property check, which matters:
 * widening these signatures to forward caller options also removed the compiler's objection to
 * `changePassword({ …, password: plaintext })` — a plaintext credential that would land in the
 * request body and from there in proxy logs, APM body capture and error reporters. Naming the
 * foreign credential keys `never` puts that objection back without closing the passthrough.
 *
 * @typeParam T - whatever the caller actually passes
 * @typeParam Own - the credential keys this method legitimately carries
 */
type NoStrayCredential<T, Own extends string> = Omit<{ currentPassword?: never; newPassword?: never; password?: never }, Own> & T;

/**
 * Parameters of a sign-in through a social provider (`POST <basePath>/sign-in/social`), as
 * Better-Auth takes them. `provider` is the key the API configured under
 * `betterAuth.socialProviders` (`'google'`, `'github'`, `'microsoft'`, …); `/iam/features` lists
 * the enabled ones as `socialProviders`.
 *
 * Without `idToken` the answer is the provider's authorization URL and the browser goes there.
 * It comes back to `callbackURL` signed in, or to `errorCallbackURL` with `?error=`. Both must be
 * absolute URLs of an origin the API trusts (`trustedOrigins`): Better-Auth resolves a relative
 * value against the API.
 */
export interface LtSocialSignInParams {
  /** Data Better-Auth carries through the OAuth flow and hands to its hooks. */
  additionalData?: Record<string, unknown>;
  /**
   * Extra query parameters for the provider's authorization URL, for this request only.
   * `{ prompt: 'none' }` asks for a silent sign-in: the provider answers without showing
   * anything, with the session if the user has one there and with an error otherwise
   * (`errorCallbackURL`). `{ prompt: 'select_account' }` lets the user pick another account.
   */
  additionalParams?: Record<string, string>;
  /** Where the browser lands after a successful sign-in. */
  callbackURL?: string;
  /** Answer with the authorization URL without navigating to it. */
  disableRedirect?: boolean;
  /** Where the browser lands when the provider or Better-Auth refuses; the reason is in `?error=`. */
  errorCallbackURL?: string;
  /**
   * Sign in with an ID token the provider already issued for this application, without a
   * redirect: an app inside a host that knows the user (Microsoft Teams, a native shell).
   */
  idToken?: { accessToken?: string; nonce?: string; refreshToken?: string; token: string };
  /** The account to suggest to the provider (an e-mail address), which skips its account picker. */
  loginHint?: string;
  /** Where the browser lands after a sign-in that created the account. */
  newUserCallbackURL?: string;
  /** The provider's key on the API. */
  provider: string;
  /** Ask for a new account where the provider is configured with `disableImplicitSignUp`. */
  requestSignUp?: boolean;
  /** Scopes to request on top of the ones the API configured. */
  scopes?: string[];
}

/**
 * A second factor a sign-in can be finished with: `totp`, a code from an authenticator app
 * (`twoFactor.verifyTotp`), or `otp`, a code by e-mail (`twoFactor.sendOtp` then
 * `twoFactor.verifyOtp`, nest-server >= 12.20.1 with `betterAuth.twoFactor.otp`).
 */
export type LtTwoFactorMethod = 'otp' | 'totp';

export interface UseLtAuthReturn {
  // Auth state
  authMode: ComputedRef<LtAuthMode>;
  isAuthenticated: ComputedRef<boolean>;
  isJwtMode: ComputedRef<boolean>;
  isLoading: ComputedRef<boolean>;
  jwtToken: Ref<string | null>;
  user: ComputedRef<LtUser | null>;

  // User properties
  /**
   * Returns `true` when the current user has ANY of the given roles (union).
   * Same shape-tolerance and UX-gate-only caveats as {@link UseLtAuthReturn.hasRole}.
   *
   * @example
   * // <NuxtLink v-if="hasAnyRole('admin', 'editor')" to="/manage">Manage</NuxtLink>
   */
  hasAnyRole: (...roles: string[]) => boolean;
  /**
   * Returns `true` when the current user has `role` in EITHER supported shape:
   * `role === role` (Better-Auth admin plugin) or `roles` containing it
   * (`@lenne.tech/nest-server`; see {@link LtUser.roles}). A malformed non-array
   * `roles` degrades to `false` — never throws, never fail-opens via
   * `String.prototype.includes` substring matching. Reads `user` live, so call it
   * from a template or `computed` for reactivity.
   *
   * Prefer this over the raw `user.value?.roles?.includes(x)`, which is unguarded
   * against the string-`roles` substring-confusion this method closes.
   *
   * UX gate only — the `lt-auth-state` cache is client-writable; enforce rights
   * server-side.
   *
   * @example
   * // <button v-if="hasRole('editor')">Edit</button>
   * @see {@link LtUser.role}
   * @see {@link LtUser.roles}
   */
  hasRole: (role: string) => boolean;
  is2FAEnabled: ComputedRef<boolean>;
  /**
   * `true` when the current user is an admin in EITHER supported shape:
   * `role === 'admin'` (Better-Auth admin plugin) or `roles` containing `'admin'`
   * (`@lenne.tech/nest-server`; see {@link LtUser.roles}). Equivalent to
   * `hasRole('admin')`. A malformed non-array `roles` degrades to `false` (never
   * throws, never fail-opens). Independent of the `enableAdmin` module option,
   * which only toggles the Better-Auth admin *client plugin*.
   *
   * UX gate only: the `lt-auth-state` cache it reads is client-writable, so treat
   * this as "what to render", never as the gate itself. Enforce admin rights
   * server-side.
   *
   * @see {@link UseLtAuthReturn.hasRole}
   * @see {@link LtUser.roles}
   */
  isAdmin: ComputedRef<boolean>;

  // Feature detection
  features: ComputedRef<Record<string, boolean | number | string[]>>;
  fetchFeatures: () => Promise<Record<string, boolean | number | string[]>>;

  // Auth actions
  authenticateWithPasskey: () => Promise<LtPasskeyAuthResult>;
  /**
   * Change the password of the signed-in user. Both passwords are hashed client-side.
   *
   * Pass `revokeOtherSessions: true` after a suspected compromise — Better Auth reads it on the
   * `update-user` route and ends every other session. Until 1.16.0 the wrapper silently dropped
   * it, so a caller believed foreign sessions were ended when they were not.
   */
  changePassword: <T extends { currentPassword: string; newPassword: string }>(
    params: NoStrayCredential<T, 'currentPassword' | 'newPassword'>,
    options?: unknown,
  ) => Promise<unknown>;
  clearUser: () => void;
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  refreshJwtToken: () => Promise<boolean>;
  registerPasskey: (name?: string) => Promise<LtPasskeyRegisterResult>;

  /**
   * Ask for a password-reset mail.
   *
   * `redirectTo` MUST be an absolute app URL — Better Auth resolves it against the API
   * origin, so a relative value lands on the API host, the route does not exist, and the
   * answer is a 403 with no mail sent. In an lt starter project `appUrl()` builds one; elsewhere
   * construct it yourself, e.g. `new URL('/auth/reset-password', config.public.siteUrl).toString()`.
   *
   * **SECURITY: never build `redirectTo` from `route.query`, a referrer, or a form field.** The
   * reset redirect carries a live single-use token, so an attacker-controlled value is account
   * takeover rather than phishing. What holds it back is `trustedOrigins` rejecting foreign
   * origins — a project that widens that removes the last barrier.
   *
   * From `@lenne.tech/nest-server` 11.38.0 the reset mail links straight to the app, so
   * `redirectTo` is no longer consulted on the default path. It stays load-bearing where a project
   * sets `betterAuth.emailVerification.passwordResetLink: false` to keep Better Auth's own link.
   *
   * Generic rather than a closed shape: this is a passthrough, and a closed shape would push
   * callers back to the raw client for any option the library has not enumerated yet — which is
   * how hand-rolled reset flows start.
   *
   * @example
   * const { requestPasswordReset } = useLtAuth();
   * await requestPasswordReset({
   *   email,
   *   redirectTo: new URL('/auth/reset-password', config.public.siteUrl).toString(),
   * });
   * @see {@link UseLtAuthReturn.resetPassword} — step two, with the token from the query string.
   */
  requestPasswordReset: <T extends { email: string }>(params: NoStrayCredential<T, never>, options?: unknown) => Promise<unknown>;

  /**
   * Set a new password from a reset token. The password is hashed client-side.
   *
   * **The minimum-length rule has to live in your form.** Better Auth checks `minPasswordLength`
   * against the value it RECEIVES, and this client hashes first — so the server sees 64 characters
   * whatever the user typed, on every version. That is a consequence of client-side hashing, not
   * of any particular server release. The lt starter's `reset-password.vue`, `register.vue` and
   * `setup.vue` declare `v.minLength(8)`; a project using this package without those forms has to
   * add it.
   *
   * Takes `{ newPassword, token }` and nothing else — better-auth's `/reset-password` body schema
   * carries no `redirectTo`, so the absolute-URL trap applies one step earlier, on
   * {@link UseLtAuthReturn.requestPasswordReset}.
   *
   * @example
   * const { resetPassword } = useLtAuth();
   * await resetPassword({ newPassword, token: route.query.token as string });
   */
  resetPassword: <T extends { newPassword: string; token: string }>(params: NoStrayCredential<T, 'newPassword'>, options?: unknown) => Promise<unknown>;
  /**
   * Store the authenticated user.
   *
   * Accepts {@link LtUserInput}, so `getSession().data.user` can be handed over unchanged —
   * Better Auth writes "no picture" as `image: null`, which this normalises to `undefined`
   * before storing. Readers of {@link LtUser} keep a single empty case. An inline `data:` image
   * is not stored either (see {@link LtUser.image}).
   *
   * Without `mode`, an update of the signed-in user (same `id`, e.g. `{ ...user.value,
   * twoFactorEnabled: true }`) keeps the current auth mode, and any other user starts on the
   * cookie session (since 4.0.5; before, every call without `mode` meant `'cookie'`). `'jwt'`
   * without a stored JWT falls back to `'cookie'` and fetches the JWT.
   */
  setUser: (userData: LtUserInput | null, mode?: LtAuthMode) => void;
  signIn: {
    email: <T extends { email: string; password: string; rememberMe?: boolean }>(params: NoStrayCredential<T, 'password'>, options?: unknown) => Promise<unknown>;
    passkey?: (options?: unknown) => Promise<unknown>;
    /**
     * Sign-in through a social provider the API configured (see {@link LtSocialSignInParams}).
     * A redirect answer leaves the page; an ID-token answer signs the user in at once, on the
     * cookie session, with the JWT fetched from `/iam/token`.
     */
    social: (params: LtSocialSignInParams, options?: unknown) => Promise<unknown>;
  };
  signOut: (options?: unknown) => Promise<unknown>;
  signUp: {
    email: <T extends { email: string; name: string; password: string }>(params: NoStrayCredential<T, 'password'>, options?: unknown) => Promise<unknown>;
  };
  switchToJwtMode: () => Promise<boolean>;
  /**
   * Re-validates the session (app start, hard reload) through `get-session` and merges the
   * session user onto the cached one. `true` while signed in.
   *
   * The signed-in user keeps JWT mode while a JWT is stored, and the stored JWT is sent while a
   * new one is fetched in the background (since 4.0.6; before, every page load switched to cookie
   * mode until the new JWT came). Another user, or JWT mode without a stored JWT, starts on the
   * cookie session.
   *
   * When the API has no session for the cached user any more (confirmed by a direct
   * `get-session`), the user is cleared and the result is `false` (since 4.0.6; before, the cached
   * user counted as signed in). JWT mode with a stored JWT, a timeout and a failed request keep
   * the user.
   */
  validateSession: () => Promise<boolean>;

  // Better Auth client passthrough
  passkey?: unknown;
  /**
   * Better-Auth's two-factor methods (`enable`, `disable` and `generateBackupCodes` hash the
   * password, as on `useLtAuthClient()`).
   *
   * `verifyTotp`, `verifyOtp` and `verifyBackupCode` also finish a sign-in that stopped at the
   * second factor: they put the user into the auth state on the cookie session and fetch the JWT
   * from `/iam/token`. The session token Better-Auth puts into their answer is never stored; in
   * the readable token cookie it would be one XSS away from an attacker. Use these on a 2FA
   * sign-in page rather than `useLtAuthClient().twoFactor` plus `setUser()`.
   */
  twoFactor: Record<string, unknown> & {
    /**
     * Turn 2FA on for the signed-in user. Without `method` (or with `'totp'`) the answer carries
     * the `totpURI` for the authenticator app, and 2FA is on once `verifyTotp` confirms a code, as
     * before. With `method: 'otp'` (nest-server >= 12.20.1 with `betterAuth.twoFactor.otp`) the
     * server turns it on at once and answers `{ method: 'otp' }` (nest-server 12.20.1 adds
     * `backupCodes`); the signed-in user is then stored with `twoFactorEnabled: true`, in the auth
     * mode it had.
     */
    enable: <T extends { issuer?: string; method?: LtTwoFactorMethod; password: string }>(params: NoStrayCredential<T, 'password'>, options?: unknown) => Promise<unknown>;
    /**
     * Mail a sign-in code to the user whose sign-in waits for the second factor (nest-server >=
     * 12.20.1 with `betterAuth.twoFactor.otp`). Offer it only while {@link UseLtAuthReturn.twoFactorMethods}
     * contains `'otp'`: the answer is `{ status: true }` also when the server mails nothing (a
     * user with an authenticator app, unless the API sets `otp.offerToTotpUsers`).
     */
    sendOtp: (params?: { trustDevice?: boolean }, options?: unknown) => Promise<unknown>;
    verifyBackupCode: <T extends { code: string }>(params: T, options?: unknown) => Promise<unknown>;
    /**
     * Verify the code from the mail; `trustDevice: true` skips the second factor on this device for
     * 30 days. The signature is `verifyTotp`'s on purpose: a page picks one of them
     * (`useOtp ? twoFactor.verifyOtp : twoFactor.verifyTotp`) and calls the result, which
     * TypeScript refuses for a union of differing generic signatures.
     */
    verifyOtp: <T extends { code: string }>(params: T, options?: unknown) => Promise<unknown>;
    verifyTotp: <T extends { code: string }>(params: T, options?: unknown) => Promise<unknown>;
  };
  /**
   * The second factors the sign-in that waits for one can be finished with, from the answer of
   * `signIn.email()` (`twoFactorMethods`, nest-server >= 12.20.1): `['totp']`, `['otp']` or both.
   * Empty while no sign-in waits; set back to empty by a sign-in that is finished (second
   * factor, passkey, social), a sign-in that did not wait for a second factor or failed, a
   * sign-up, and `signOut()`.
   *
   * Offer the e-mail code only while this contains `'otp'`. A user who set up an authenticator
   * app is named `totp` alone, and `sendOtp()` mails them nothing (unless the API sets
   * `otp.offerToTotpUsers`). An answer that waits without naming them comes from an API before
   * 12.20.1, which knew only the authenticator app (`['totp']`), or from a newer one that could
   * not read them for this user (then `features.value.twoFactorMethods`, what the API offers at
   * all). Shared state of this tab (`useState`), so the login page and the 2FA page see the same
   * list; a reload of the 2FA page empties it. Backup codes are never listed. Better-Auth (1.7)
   * keeps them with the authenticator app's record; for the e-mail code nest-server 12.20.1
   * writes that record. Without it `verifyBackupCode` answers `BACKUP_CODES_NOT_ENABLED`.
   */
  twoFactorMethods: ComputedRef<LtTwoFactorMethod[]>;
}
