/**
 * Shared authentication state for Cookie/JWT dual-mode authentication
 *
 * This module provides a reactive state that is shared between:
 * - auth-client.ts (uses it for customFetch)
 * - use-lt-auth.ts (manages the state)
 *
 * Auth Mode Strategy:
 * 1. Primary: Session cookies (more secure, HttpOnly)
 * 2. JWT tokens, only with an API that reports `jwt: true` in `/features` (since 4.1.0)
 *
 * The state is persisted in cookies for SSR compatibility.
 */

import { useRuntimeConfig } from '#imports';
import type { LtAuthMode, LtAuthState, LtTenantRuntimeConfig, LtTenantSelection, LtUserInput } from '../types';
import { LT_TENANT_COOKIE_DEFAULT, LT_TENANT_COOKIE_MAX_AGE } from './tenant-options';

// =============================================================================
// Runtime Config outside the Nuxt context (client)
// =============================================================================

/**
 * The app's runtime config, kept as a safety net for the tenant header in the browser.
 *
 * The header is decided per request, outside any component. In the browser Nuxt keeps its app as
 * a singleton once the plugins ran (`callWithNuxt` → `nuxtAppCtx.set()`), so `useRuntimeConfig()`
 * normally answers there even after an `await`; it throws (NUXT_E1001) only where no app is set,
 * e.g. with several Nuxt apps on one page. Every reader's `catch` would turn that throw into
 * "tenant context off" and send the request without the header, so the plugin hands the config in
 * once. (The offers 403 `LTNS_0105` of Dec 2026 had another cause: the `$fetch` wrapper the plugin
 * used then was never reached, see `tenant-header.client.ts`.)
 *
 * Client only: on the server the module scope is shared by every request Nitro serves at once.
 */
let ltClientRuntimeConfig: null | Record<string, any> = null;

/** INTERNAL: hand in the app's runtime config (`nuxtApp.$config`) once, in a client plugin. */
export function rememberLtClientRuntimeConfig(config: unknown): void {
  if (import.meta.client && config && typeof config === 'object') {
    ltClientRuntimeConfig = config as Record<string, any>;
  }
}

/** INTERNAL — test-only: forget the remembered runtime config. */
export function resetLtClientRuntimeConfig(): void {
  ltClientRuntimeConfig = null;
}

/**
 * `useRuntimeConfig()`, or in the browser outside the Nuxt context the config a plugin remembered.
 * Throws like `useRuntimeConfig()` when neither is there, so every caller keeps its `catch`.
 */
function useLtRuntimeConfig(): Record<string, any> {
  try {
    return useRuntimeConfig() as Record<string, any>;
  } catch (error) {
    if (import.meta.client && ltClientRuntimeConfig) {
      return ltClientRuntimeConfig;
    }
    throw error;
  }
}

// =============================================================================
// Cookie Name Resolution
// =============================================================================

/** Default name of the auth-state cookie. Used when the module config has not been resolved yet. */
export const LT_AUTH_STATE_COOKIE_DEFAULT = 'lt-auth-state';
/** Default name of the JWT-token cookie. Used when the module config has not been resolved yet. */
export const LT_JWT_TOKEN_COOKIE_DEFAULT = 'lt-jwt-token';

/**
 * Sanitise a raw prefix into a valid cookie-name token. Only RFC 6265
 * token characters survive (`[A-Za-z0-9._-]`); surrounding whitespace and any
 * illegal character (space, `;`, `=`, …) are stripped so a typo can never
 * produce a malformed `Set-Cookie` name. Returns `''` for non-strings / empties.
 */
function sanitizeCookiePrefix(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().replace(/[^A-Za-z0-9._-]/g, '');
}

/**
 * Resolve the cookie prefix that drives the auth cookie names.
 *
 * A single, dedicated, OPT-IN knob with a safe default:
 *   - **`cookiePrefix`** (`NUXT_PUBLIC_COOKIE_PREFIX` →
 *     `runtimeConfig.public.cookiePrefix`) → `<prefix>-auth-state` /
 *     `<prefix>-jwt-token`. Lets a project run with its own cookie namespace —
 *     e.g. several lenne.tech apps on a shared host during development, where
 *     cookies collide by host (not port) and would otherwise read each other's
 *     `lt-auth-state` (a "ghost" user from the other project).
 *   - otherwise `''` → the default `lt-auth-state` / `lt-jwt-token`.
 *
 * The cookie name follows this setting only, never a value set for another
 * purpose (such as a project slug). Deriving it from one would rename the auth
 * cookies of every project that sets that value on a mere upgrade: every user is
 * signed out, custom middleware that reads `lt-auth-state` directly bounces valid
 * sessions, and frontend and backend have to be deployed in lockstep.
 *
 * IMPORTANT: when you set `cookiePrefix`, mirror it on the backend
 * (`COOKIE_PREFIX` env — see nest-server `resolveBetterAuthCookiePrefix`) so
 * both sides always agree on the cookie name.
 */
export function resolveLtCookiePrefix(pub: null | Record<string, any> | undefined): string {
  return sanitizeCookiePrefix(pub?.cookiePrefix);
}

/**
 * Resolve the configured auth cookie names from runtime config.
 *
 * **Per-project isolation (collision avoidance).** Cookies are scoped by
 * host+path, NOT by port. Two lenne.tech apps sharing a host during development
 * (e.g. both on `localhost`) would otherwise read each other's `lt-auth-state`
 * cookie — surfacing a "ghost" user from the other project. The cookie name is
 * therefore derived from a per-project prefix (see {@link resolveLtCookiePrefix}).
 *
 * Resolution order:
 *   1. an explicitly configured `cookieNames.state/token` (exact name) always wins;
 *   2. otherwise `<prefix>-auth-state` / `<prefix>-jwt-token` where `prefix`
 *      comes from {@link resolveLtCookiePrefix} (the opt-in `cookiePrefix`);
 *   3. otherwise fall back to the legacy `lt-auth-state` / `lt-jwt-token`
 *      (backward compatible — no behaviour change for apps without a prefix).
 *
 * Falls back to the defaults so callers keep working even outside a Nuxt
 * context (tests, edge SSR boots).
 */
export function getLtAuthCookieNames(): { state: string; token: string } {
  try {
    const runtimeConfig = useLtRuntimeConfig();
    const pub = runtimeConfig.public as Record<string, any>;
    const configured = pub?.ltExtensions?.auth?.cookieNames;
    const prefix = resolveLtCookiePrefix(pub);

    // An explicit config value (anything other than the module default) wins;
    // otherwise derive from the resolved prefix; otherwise keep the legacy name.
    const state = configured?.state && configured.state !== LT_AUTH_STATE_COOKIE_DEFAULT ? configured.state : prefix ? `${prefix}-auth-state` : LT_AUTH_STATE_COOKIE_DEFAULT;
    const token = configured?.token && configured.token !== LT_JWT_TOKEN_COOKIE_DEFAULT ? configured.token : prefix ? `${prefix}-jwt-token` : LT_JWT_TOKEN_COOKIE_DEFAULT;
    return { state, token };
  } catch {
    return { state: LT_AUTH_STATE_COOKIE_DEFAULT, token: LT_JWT_TOKEN_COOKIE_DEFAULT };
  }
}

/**
 * Resolve the authoritative auth state from a raw `Cookie` header /
 * `document.cookie` string, tolerating **multiple** auth-state cookies with the
 * same name.
 *
 * A deployed setup can end up with TWO auth-state cookies in parallel — a
 * host-only one (written by `useCookie` / `setUser`) and a domain-scoped one
 * (e.g. set by a backend SAML callback with `Domain=<appHost>` so it is
 * readable across `app` and `api.app`). They can disagree: one carries the
 * signed-in user, the other a stale `{ user: null }` left behind by a partial
 * clear. A naive single-value read (`useCookie`, or `document.cookie.find`)
 * may pick the stale twin and wrongly report the user as logged out — which
 * makes SSR auth guards bounce a perfectly valid session to the login page.
 *
 * This scans ALL matching entries and prefers the one that actually carries a
 * `user`; only when none do does it return the (user-less) fallback state.
 *
 * SECURITY NOTE: preferring the user-bearing twin is intentional and required —
 * preferring the `{ user: null }` twin is exactly what caused the random logout.
 * `lt-auth-state` is a NON-authoritative client convenience cache for the app
 * shell, NOT the session identifier (that is the httpOnly session cookie, e.g.
 * `iam.session_token`). A forged/injected user-bearing cookie therefore yields
 * at most UI spoofing ("looks logged in") — every real API/server call still
 * authenticates against the httpOnly session and 401s. This trust boundary is
 * unchanged by the duplicate-tolerant read; it only decides which twin wins.
 */
export function resolveLtAuthState(cookieString: string, stateCookieName?: string): LtAuthState | null {
  const name = stateCookieName || getLtAuthCookieNames().state;
  const prefix = `${name}=`;
  let fallback: LtAuthState | null = null;
  for (const entry of (cookieString || '').split('; ')) {
    if (!entry.startsWith(prefix)) continue;
    try {
      const state = JSON.parse(decodeURIComponent(entry.slice(prefix.length))) as LtAuthState;
      if (state?.user) {
        return state;
      }
      if (state) {
        fallback = state;
      }
    } catch {
      // Skip malformed cookie entries
    }
  }
  return fallback;
}

// =============================================================================
// One-shot Warnings
// =============================================================================

/**
 * Keys of the warnings this module instance has already emitted.
 *
 * The conditions behind these warnings (missing API URL, implicit dev proxy) are
 * read from `runtimeConfig` and are therefore constant for the lifetime of the
 * module instance — repeating a warning per call carries no new information and
 * drowns surrounding output. One module instance means once per page load in the
 * client bundle, once per process in the server bundle.
 */
const warnedKeys = new Set<string>();

/** Emit `message` the first time `key` is seen; ignore every later call. */
function warnOnce(key: string, message: string): void {
  if (warnedKeys.has(key)) {
    return;
  }
  warnedKeys.add(key);
  console.warn(message);
}

/**
 * Warn, once, when `auth.enableAdmin` is on but the backend's `/iam/features` reports no admin
 * plugin (DEV-4076).
 *
 * `@lenne.tech/nest-server` does not register Better-Auth's `admin()` plugin: every `admin.*` call
 * answers 404, and `admin.createUser` / `admin.setUserPassword` would send their passwords unhashed
 * if a server ever answered them. A backend that does serve the routes reports `admin: true`.
 *
 * INTERNAL — called by `useLtAuth().fetchFeatures()`. Not part of the public API.
 */
export function warnLtAdminPluginUnserved(features: Record<string, unknown>): void {
  try {
    const enableAdmin = (useRuntimeConfig().public as Record<string, any>)?.ltExtensions?.auth?.enableAdmin;
    if (enableAdmin !== true || features.admin === true) {
      return;
    }
  } catch {
    return;
  }
  warnOnce(
    'admin-plugin-unserved',
    '[LtAuth] ltExtensions.auth.enableAdmin is on, but the API reports no admin plugin (no `admin` in /iam/features). ' +
      'admin.* calls answer 404, and admin.createUser / admin.setUserPassword are not password-hashed by this module. ' +
      'Switch enableAdmin off unless your backend serves the Better-Auth admin routes.',
  );
}

/**
 * Clear the one-shot warning state.
 *
 * INTERNAL — test-only. Module-scope state survives every test in a file that
 * does not call `vi.resetModules()`, which would make assertions on these
 * warnings depend on test order. Production code must never call this.
 */
export function resetLtWarnOnceState(): void {
  warnedKeys.clear();
}

// =============================================================================
// API Proxy Detection
// =============================================================================

/**
 * Determines if HTTP requests should use the Nuxt Vite dev proxy.
 *
 * When `true`, client-side requests are prefixed with `/api/` so the
 * Vite dev server can forward them to the backend. The proxy strips
 * the `/api/` prefix before forwarding, so the backend receives the
 * original path (e.g., `/iam/sign-in`, `/i18n/errors/de`).
 *
 * **Why a proxy?**
 * In local development the frontend (localhost:3001) and backend
 * (localhost:3000) run on different ports. Browsers enforce same-origin
 * policy for cookies, which breaks session-based authentication.
 * The Vite proxy makes all requests appear same-origin.
 *
 * **How is this controlled?**
 * Set `NUXT_PUBLIC_API_PROXY=true` in your `.env` file to enable the proxy.
 * Nuxt auto-maps this to `runtimeConfig.public.apiProxy`.
 * This should ONLY be enabled for local development (`nuxt dev`).
 * On deployed stages (develop, test, preview, production) the proxy
 * must NOT be enabled — requests go directly to the backend.
 *
 * **Fallback:** If `apiProxy` is not configured, the function checks
 * whether the app runs under `nuxt dev` (buildId === 'dev'). If so,
 * the proxy is activated with a prominent console warning so the
 * implicit activation is immediately visible.
 *
 * **SSR never uses the proxy** — server-side requests call the backend
 * directly via `runtimeConfig.apiUrl`.
 *
 * @returns true if the `/api/` proxy prefix should be used for client requests
 *
 * @see https://github.com/lenneTech/nuxt-base-starter — Vite proxy configuration
 */
export function isLocalDevApiProxy(): boolean {
  // SSR: always call backend directly — no proxy needed
  if (import.meta.server) {
    return false;
  }
  return isLtApiProxyConfigured();
}

/**
 * Whether the browser's requests use the dev-proxy prefix, read from the runtime config alone.
 *
 * Same answer during SSR and in the browser, unlike {@link isLocalDevApiProxy}, which is `false` on
 * the server because the server itself never goes through the proxy. For URLs the server renders
 * and the browser follows (see {@link buildLtPublicApiUrl}).
 */
function isLtApiProxyConfigured(): boolean {
  try {
    const runtimeConfig = useLtRuntimeConfig();
    const apiProxy = (runtimeConfig.public as Record<string, unknown>)?.apiProxy;

    // Explicit configuration: NUXT_PUBLIC_API_PROXY=true
    if (apiProxy !== undefined && apiProxy !== null && apiProxy !== '') {
      return apiProxy === true || apiProxy === 'true';
    }

    // Fallback: activate proxy under `nuxt dev` with a warning
    const buildId = (runtimeConfig as Record<string, unknown>)?.app && ((runtimeConfig as Record<string, unknown>).app as Record<string, unknown>)?.buildId;
    if (buildId === 'dev') {
      warnOnce(
        'api-proxy-fallback',
        '\n⚠️  [LtExtensions] API proxy activated implicitly because nuxt dev was detected.\n' +
          '    To make this explicit, add NUXT_PUBLIC_API_PROXY=true to your .env file.\n' +
          '    If you do NOT want the proxy, set NUXT_PUBLIC_API_PROXY=false.\n',
      );
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

// =============================================================================
// API URL Builder
// =============================================================================

/**
 * The warning emitted when no API URL is configured, per render scope.
 *
 * Keyed by scope rather than passed in by the caller: the wording and the env
 * var to set follow from the scope alone, so a lookup makes a caller/message
 * mismatch (telling a browser to set the server-only `NUXT_API_URL`) impossible.
 */
const MISSING_API_URL_WARNING: Record<'client' | 'server', string> = {
  client:
    '[LtExtensions] No API URL configured. Set NUXT_PUBLIC_API_URL. ' +
    'API paths stay relative and resolve against the app origin, so auth and setup calls ' +
    '404 unless the app is served behind a same-origin reverse proxy.',
  server:
    '[LtExtensions] No API URL configured for SSR. Set NUXT_API_URL or NUXT_PUBLIC_API_URL. ' +
    'API paths stay relative, so server-side requests never reach the backend: $fetch ' +
    'sends them to this Nitro server itself and global fetch rejects them as an invalid URL.',
};

/** Strip any trailing slashes so `${baseUrl}${path}` never produces a double slash. */
function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Outcome of resolving the API base URL for the current render scope.
 *
 * INTERNAL — plumbing for {@link buildLtApiUrl} and the `lt-config-check` plugin.
 * Not part of the public API (absent from the package barrels and auto-imports);
 * reachable only via a deep path import. Shape may change without a major bump.
 */
export interface LtApiUrlResolution {
  /** Base URL to prefix onto API paths. `'/api'` in proxy mode, `''` when unresolved. */
  baseUrl: string;
  /** `true` when no API URL is configured for {@link scope}. */
  missing: boolean;
  /** `true` when the Vite dev proxy prefix is in use (see {@link isLocalDevApiProxy}). */
  proxy: boolean;
  /** The render scope the resolution was performed for. */
  scope: 'client' | 'server';
}

/**
 * Resolve the API base URL for the current render scope.
 *
 * INTERNAL — plumbing shared by {@link buildLtApiUrl} and the `lt-config-check`
 * plugin; not part of the public API (absent from the barrels and auto-imports).
 *
 * Pure: it reads `runtimeConfig` and reports what it found, but never logs and
 * never mutates. The `missing` flag lets callers decide how to surface the
 * misconfiguration — {@link buildLtApiUrl} warns lazily, the `lt-config-check`
 * plugin warns eagerly at app init. Both funnel through the same one-shot key,
 * so the user sees exactly one warning either way.
 *
 * Throws when called outside a Nuxt runtime-config context; callers catch.
 */
export function resolveLtApiBaseUrl(): LtApiUrlResolution {
  const runtimeConfig = useLtRuntimeConfig();
  const publicUrl = (runtimeConfig.public as Record<string, string>).apiUrl || '';
  const authBaseURL = (runtimeConfig.public as Record<string, any>)?.ltExtensions?.auth?.baseURL || '';

  if (import.meta.server) {
    const apiUrl = (runtimeConfig as Record<string, string>).apiUrl || publicUrl || authBaseURL;
    return { baseUrl: stripTrailingSlashes(apiUrl), missing: !apiUrl, proxy: false, scope: 'server' };
  }

  if (isLocalDevApiProxy()) {
    return { baseUrl: '/api', missing: false, proxy: true, scope: 'client' };
  }

  const apiUrl = publicUrl || authBaseURL;
  return { baseUrl: stripTrailingSlashes(apiUrl), missing: !apiUrl, proxy: false, scope: 'client' };
}

/**
 * Warn — at most once per module instance — that no API URL is configured.
 *
 * INTERNAL — shared by {@link buildLtApiUrl} and the `lt-config-check` plugin so
 * an eager boot-time check and a lazy first-URL check never double-report. Not
 * part of the public API (absent from the barrels and auto-imports).
 */
export function warnMissingLtApiUrl(scope: 'client' | 'server'): void {
  warnOnce(`missing-api-url:${scope}`, MISSING_API_URL_WARNING[scope]);
}

/**
 * Build a full API URL for a given path, handling SSR, proxy, and direct modes.
 *
 * **For requests only, never for a URL that ends up in HTML.** During SSR this returns the
 * server-only `NUXT_API_URL`, an internal address such as `http://api:3000`. Anything rendered with
 * it (`src`, `href`, `srcset`, a CSS `url()`, a value in `useState` or another part of the SSR
 * payload) ships that address to every visitor, whose browser cannot reach it: images and
 * downloads break in production only, where the internal address differs from the public one. For
 * links and images use {@link buildLtPublicApiUrl} or `useLtFile()`. This function is for requests
 * the code makes itself (`fetch`, `$fetch`, `ltAuthFetch`).
 *
 * ## Resolution Strategy
 *
 * All environment variables are resolved **at runtime** by Nuxt's built-in
 * `NUXT_*` → `runtimeConfig` mapping. The module only declares empty default
 * keys at build time so Nuxt knows which keys to override.
 *
 * ### SSR (Server-Side Rendering)
 * Fallback chain: `NUXT_API_URL` → `NUXT_PUBLIC_API_URL` → `auth.baseURL` → `""` (warns)
 *
 * `NUXT_API_URL` allows using an internal network address (e.g., `http://api.svc.cluster.local`)
 * that is never exposed to the client bundle. If not set, the public URL is used.
 *
 * ### Client + Proxy (`NUXT_PUBLIC_API_PROXY=true`)
 * Returns `/api{path}` — the Vite dev proxy forwards to the backend and strips `/api`.
 * This ensures same-origin requests for cookies/WebAuthn. **Only for local development.**
 *
 * ### Client direct (deployed instances)
 * Fallback chain: `NUXT_PUBLIC_API_URL` → `auth.baseURL` → `""` (warns)
 *
 * ## Deployment Scenarios
 *
 * | Scenario                 | Env Vars                                      | SSR Result              | Client Result           |
 * |--------------------------|-----------------------------------------------|-------------------------|-------------------------|
 * | Local dev + proxy        | `PUBLIC_API_URL=localhost:3000, API_PROXY=true`| `localhost:3000{path}`  | `/api{path}` (proxy)    |
 * | Production (simple)      | `PUBLIC_API_URL=api.example.com`               | `api.example.com{path}` | `api.example.com{path}` |
 * | Production (internal)    | `PUBLIC_API_URL=..., API_URL=api-internal:3000`| `api-internal:3000{path}` | `api.example.com{path}` |
 * | Legacy (nuxt.config only)| `auth.baseURL` in config                       | `{baseURL}{path}`       | `{baseURL}{path}`       |
 *
 * Trailing slashes on the base URL are automatically stripped.
 *
 * A missing API URL is reported at most once per module instance — the condition
 * is constant for the process, so repeating it per call only drowns other output.
 *
 * @param path - The API path (e.g., `/system-setup/status`, `/i18n/errors/de`)
 */
export function buildLtApiUrl(path: string): string {
  try {
    const { baseUrl, missing, scope } = resolveLtApiBaseUrl();
    if (missing) {
      warnMissingLtApiUrl(scope);
    }
    return `${baseUrl}${path}`;
  } catch {
    return path;
  }
}

/**
 * The URL the browser uses for an API path, built the same way during SSR.
 *
 * Use it for every API URL that ends up in HTML: `src`, `href`, `srcset`, avatars, images,
 * downloads, a CSS `url()`, or a value stored in `useState` (the SSR payload is part of the HTML).
 * {@link buildLtApiUrl} would put the server-only `NUXT_API_URL` (an internal cluster address
 * such as `http://api:3000`) into the HTML during SSR, and behind the dev proxy the server and the
 * browser would render different strings, a hydration mismatch. File links of `useLtFile()` use
 * this already. Requests the server makes itself keep using {@link buildLtApiUrl}.
 *
 * ```vue
 * <img :src="buildLtPublicApiUrl(`/users/${user.id}/avatar`)" alt="">
 * ```
 *
 * `/api` + path while the dev proxy is on, otherwise `NUXT_PUBLIC_API_URL` (or `auth.baseURL`) +
 * path; relative (with the one-shot warning) when neither is configured.
 *
 * @param path - The API path (e.g. `/files/abc`)
 */
export function buildLtPublicApiUrl(path: string): string {
  try {
    const { baseUrl, missing } = resolveLtPublicApiBaseUrl();
    if (missing) {
      warnMissingLtApiUrl('client');
    }
    return `${baseUrl}${path}`;
  } catch {
    return path;
  }
}

/**
 * The base of {@link buildLtPublicApiUrl}: `'/api'` behind the dev proxy, otherwise the public API
 * URL; `missing` when neither is configured.
 *
 * INTERNAL — for callers that read the base once, while the Nuxt context exists, and build URLs
 * later (`useLtFile()`: after an `await` in a `useAsyncData` handler, `useRuntimeConfig()` throws
 * during SSR). Throws outside a Nuxt runtime-config context; callers catch.
 */
export function resolveLtPublicApiBaseUrl(): { baseUrl: string; missing: boolean } {
  if (isLtApiProxyConfigured()) {
    return { baseUrl: '/api', missing: false };
  }
  const pub = useRuntimeConfig().public as Record<string, any>;
  const publicUrl = pub.apiUrl || pub.ltExtensions?.auth?.baseURL || '';
  return { baseUrl: stripTrailingSlashes(publicUrl), missing: !publicUrl };
}

// =============================================================================
// Auth State Functions
// =============================================================================

/**
 * Whether `value` is an inline image: a string with the `data:` scheme, in any case and after
 * leading whitespace, as a browser takes it in `src`.
 */
function isLtInlineImage(value: unknown): boolean {
  return typeof value === 'string' && /^\s*data:/i.test(value);
}

/**
 * The auth state as it is stored: in the `lt-auth-state` cookie, in the `useCookie` ref Nuxt
 * serialises into that cookie (also during SSR), and therefore in `useLtAuth().user`. Every writer
 * of the auth state goes through this function, so they all store the same thing.
 *
 * - `image: null` (Better-Auth's "no picture") becomes `undefined`: readers have one empty case.
 * - An inline image (a `data:` URL) is left out, whatever its size. Better-Auth's Microsoft provider
 *   stores the profile photo as one unless the API sets `disableProfilePhoto`, and a few KB of it
 *   push the cookie past the browser's limit of 4096 bytes. The browser drops such a cookie without
 *   an error, and the next page load finds a signed-in user signed out. An app that shows the photo
 *   reads it from the session answer (`GET <basePath>/get-session`).
 * - An `http(s)` URL or a path stays as it is, and so does every other field.
 *
 * INTERNAL: used by `useLtAuth()` and {@link setLtAuthMode}. Not part of the public API (absent
 * from the barrels and auto-imports).
 */
export function toLtStoredAuthState(state: { authMode: LtAuthMode; user: LtUserInput | null }): LtAuthState {
  const { user } = state;
  if (user === null || typeof user !== 'object') {
    // Signed out, or a malformed value from the client-writable cookie: nothing to clean.
    return state as LtAuthState;
  }
  const image = user.image ?? undefined;
  return { ...state, user: { ...user, image: isLtInlineImage(image) ? undefined : image } };
}

/**
 * Get the current auth mode from cookie
 */
export function getLtAuthMode(): LtAuthMode {
  if (import.meta.server) return 'cookie';

  // Duplicate-tolerant read (prefers the user-bearing cookie when a stale twin
  // exists) so the auth mode is not read off a `{ user: null }` shadow.
  return resolveLtAuthState(document.cookie)?.authMode || 'cookie';
}

/**
 * Whether `value` has the shape of a JWT: three dot-separated segments, the header starting with
 * `eyJ` (base64url of `{"`). The same test as nest-server's `isJwtShaped`
 * (`core-better-auth-token.helper.ts`), so client and server agree about one token.
 *
 * The token cookie (`lt-jwt-token`) is readable by every script on the page, so it may hold a JWT
 * and nothing else. Better-Auth's opaque session token (what the API keeps in the httpOnly
 * `iam.session_token` cookie) also turns up in response bodies: `two-factor/verify-totp` and
 * `verify-backup-code` answer `{ token, user }`, `passkey/verify-authentication` answers
 * `{ session, user }`. Stored as the "JWT", it was one XSS away from the attacker, for the
 * session's whole lifetime.
 */
export function isLtJwtShaped(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('eyJ') && value.split('.').length === 3;
}

/** Expires the token cookie on both slots (host-only and domain-scoped), as `clearLtAuthCookies()` does. */
function expireLtJwtTokenCookie(tokenCookieName: string): void {
  const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
  const host = globalThis.location?.hostname;
  document.cookie = `${tokenCookieName}=; path=/; max-age=0; samesite=lax${secure}`;
  if (host) {
    document.cookie = `${tokenCookieName}=; path=/; max-age=0; samesite=lax${secure}; domain=${host}`;
  }
}

/**
 * Get the JWT token from cookie.
 *
 * Anything in the token cookie that is not a JWT is deleted, not returned: a session token an
 * earlier version (or a hand-written 2FA page) stored there stays readable by any script until
 * it expires, so it is removed on the first read.
 */
export function getLtJwtToken(): string | null {
  if (import.meta.server) return null;

  try {
    const { token: tokenCookieName } = getLtAuthCookieNames();
    const cookiePrefix = `${tokenCookieName}=`;
    // Duplicate-tolerant: when host-only + domain-scoped twins coexist, prefer
    // the first NON-EMPTY token instead of whatever `.find()` happens to return
    // (which could be an empty/cleared twin) — mirrors resolveLtAuthState.
    for (const row of document.cookie.split('; ')) {
      if (!row.startsWith(cookiePrefix)) continue;
      const raw = decodeURIComponent(row.slice(cookiePrefix.length));
      // Handle JSON-encoded string (useCookie stores as JSON)
      const value = raw.startsWith('"') && raw.endsWith('"') ? (JSON.parse(raw) as string) : raw;
      if (!value) continue;
      if (!isLtJwtShaped(value)) {
        expireLtJwtTokenCookie(tokenCookieName);
        if (getLtAuthMode() === 'jwt') setLtAuthMode('cookie');
        return null;
      }
      return value;
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

/**
 * Set JWT token in cookie. A value that is not a JWT is refused and clears the cookie instead
 * (see {@link isLtJwtShaped}).
 */
export function setLtJwtToken(token: string | null): void {
  if (import.meta.server) return;

  const { token: tokenCookieName } = getLtAuthCookieNames();
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
  if (token && isLtJwtShaped(token)) {
    document.cookie = `${tokenCookieName}=${encodeURIComponent(JSON.stringify(token))}; path=/; max-age=${maxAge}; samesite=lax${secure}`;
  } else {
    expireLtJwtTokenCookie(tokenCookieName);
  }
}

/**
 * How often this tab signed out (client only, since 4.0.9). {@link clearLtAuthCookies} raises it,
 * so an explicit sign-out, the 401 interceptor's and the one of `validateSession()` all count.
 *
 * Work started before a sign-out can finish after it: a get-session answer `validateSession()`
 * waits for, a JWT from `/token`. Written then, it put the user back into `lt-auth-state` (the page
 * showed them signed in, and a guest guard sent the login page away) or stored a JWT of the session
 * that just ended (ng-base 22.1.5 has the same hole). Such work reads the count when it starts and
 * writes nothing when it changed. Internal: not exported from `/lib`.
 */
let ltSignOutEpoch = 0;

/** @internal See {@link ltSignOutEpoch}. */
export function getLtSignOutEpoch(): number {
  return ltSignOutEpoch;
}

/**
 * Hard-delete all auth cookies on logout.
 *
 * This is the single source of truth for "remove every auth cookie this
 * module owns". It expires:
 * - the configured auth-state cookie (default `lt-auth-state`)
 * - the configured JWT token cookie (default `lt-jwt-token`)
 * - the Better-Auth session fallbacks the client may have set
 *
 * Browsers only delete a cookie when the path / sameSite / secure
 * attributes match the ones used when it was written, so we mirror the
 * attributes from `setUser()` / `setLtJwtToken()`. The Better-Auth
 * session cookies are httpOnly when set by the API and cannot be touched
 * from JS — clearing them here is best-effort for any non-httpOnly
 * variant the framework might have written client-side.
 */
export function clearLtAuthCookies(): void {
  if (import.meta.server) return;
  // Whatever was started for the session that ends here writes nothing after it (see ltSignOutEpoch)
  ltSignOutEpoch++;

  const { state: stateCookieName, token: tokenCookieName } = getLtAuthCookieNames();
  const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
  // Domain-scoped twin attribute. A backend SAML callback may set the
  // auth-state cookie with `Domain=<appHost>` so it is shared across `app` and
  // `api.app`. The browser stores that as a SEPARATE cookie slot from the
  // host-only one `useCookie`/`setUser` write — clearing only host-only leaves
  // the domain-scoped twin behind, which then shadows a fresh login and was the
  // root cause of the "random session loss" loop. So we expire BOTH slots.
  const host = globalThis.location?.hostname;
  const domainAttr = host ? `; domain=${host}` : '';

  // Hard-delete the auth-state cookie on BOTH slots: max-age=0 with the same
  // attributes used by setUser() so the browser actually drops it.
  document.cookie = `${stateCookieName}=; path=/; max-age=0; samesite=lax${secure}`;
  if (domainAttr) {
    document.cookie = `${stateCookieName}=; path=/; max-age=0; samesite=lax${secure}${domainAttr}`;
  }

  // JWT token cookie — mirror setLtJwtToken's clear branch (both slots).
  document.cookie = `${tokenCookieName}=; path=/; max-age=0; samesite=lax${secure}`;
  if (domainAttr) {
    document.cookie = `${tokenCookieName}=; path=/; max-age=0; samesite=lax${secure}${domainAttr}`;
  }

  // Best-effort: clear Better-Auth client-side session cookies. These are
  // usually httpOnly (set by the API) and unreachable from JS, but covering
  // all known variants keeps stale entries out of the jar when a project
  // disables httpOnly for local debugging.
  const sessionCookieNames = ['better-auth.session_token', 'better-auth.session', '__Secure-better-auth.session_token', 'session_token', 'session'];
  for (const name of sessionCookieNames) {
    for (const path of ['/', '/api', '/api/iam', '/iam']) {
      document.cookie = `${name}=; path=${path}; max-age=0`;
      if (domainAttr) {
        document.cookie = `${name}=; path=${path}; max-age=0${domainAttr}`;
      }
    }
  }
}

/**
 * Update auth mode in the auth-state cookie
 */
export function setLtAuthMode(mode: LtAuthMode): void {
  if (import.meta.server) return;

  try {
    const { state: stateCookieName } = getLtAuthCookieNames();
    // Duplicate-tolerant read so we merge `authMode` INTO the user-bearing twin
    // instead of a stale `{ user: null }` shadow (which would drop the user).
    const existing = resolveLtAuthState(document.cookie, stateCookieName);
    const state = toLtStoredAuthState({ ...(existing ?? { user: null }), authMode: mode });

    const maxAge = 60 * 60 * 24 * 7; // 7 days
    const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${stateCookieName}=${encodeURIComponent(JSON.stringify(state))}; path=/; max-age=${maxAge}; samesite=lax${secure}`;
  } catch {
    // Ignore errors
  }
}

/**
 * Get the API base URL for auth (IAM) requests.
 *
 * Uses {@link isLocalDevApiProxy} to determine the URL strategy:
 * - **Proxy mode** (`NUXT_PUBLIC_API_PROXY=true`): Returns `/api{basePath}`
 *   (e.g., `/api/iam`) so the Vite dev proxy forwards the request to the backend.
 * - **Direct mode** (proxy disabled or not set): Returns `{baseURL}{basePath}`
 *   (e.g., `https://api.example.com/iam`) for direct backend calls.
 *
 * For requests only: during SSR it holds the server-only `NUXT_API_URL`, so it must never be
 * rendered into HTML (see {@link buildLtApiUrl}).
 *
 * @param basePath - The auth API base path. If not provided, reads from runtime config (default: '/iam')
 */
export function getLtApiBase(basePath?: string): string {
  if (!basePath) {
    try {
      const runtimeConfig = useRuntimeConfig();
      basePath = (runtimeConfig.public as Record<string, any>)?.ltExtensions?.auth?.basePath;
    } catch {
      // Ignore — use default
    }
  }
  return buildLtApiUrl(basePath || '/iam');
}

/**
 * Whether the API hands out JWTs, from the `jwt` flag of `GET <auth>/features` (client only, since
 * the module scope is shared across requests on the server). `undefined` until a features answer
 * carried the flag.
 *
 * A promise, so that a JWT request issued while the features are still on their way waits for them
 * instead of racing them: at app start `validateSession()` asks for the JWT while the first
 * `useLtAuth()` call is still fetching the features. Both requests go to the same API, so the wait
 * cannot hold up anything the token request itself would not.
 */
let ltJwtServed: Promise<boolean | undefined> | undefined;

/** The last flag {@link ltJwtServed} resolved to, for the callers that cannot wait (see {@link isLtJwtUnserved}). */
let ltJwtServedValue: boolean | undefined;

/** Whether {@link ltJwtServedValue} comes from an answer of the API (a failed request never sets it). */
let ltJwtServedAnswered = false;

/**
 * Learn from a `GET <auth>/features` request whether the API hands out JWTs at all (its `jwt` flag).
 *
 * Since 4.1.0 only `jwt: true` opens JWT mode (Kai, Dec 2026: the stack signs in through the
 * httpOnly session cookie, a JWT is the API's explicit opt-in, `betterAuth.jwt` in nest-server).
 * {@link requestLtJwt} asks `/token` only after an answer said `true`. An answer without the flag
 * (an API before nest-server 11.13.0) or a failed request means no JWT. A failed request keeps what
 * an earlier answer said; without one, the next JWT request asks again. Up to 4.0.12 everything but `jwt: false` fetched the JWT, and a
 * broken `/token` went unnoticed: the client stayed on the cookie and behaved unlike production.
 *
 * INTERNAL — called by `useLtAuth().fetchFeatures()` with its request. Not part of the public API.
 */
export function noteLtJwtServedBy(featuresRequest: Promise<unknown>): void {
  if (!import.meta.client) {
    return;
  }
  const before = ltJwtServed;
  // A failure decides nothing and is not remembered: without an earlier answer the next JWT request
  // asks again (as ng-base's ensureFeatures()). Remembered, one 502 during a deploy ended JWT renewal
  // for the tab, and a stored JWT then expired into 401s until a reload. Decided in the first
  // handler, so a JWT request right after the failed one already sees the earlier state.
  const forget = (): typeof before => {
    if (ltJwtServed === noted) {
      ltJwtServed = before;
    }
    return before;
  };
  const noted: Promise<boolean | undefined> = featuresRequest.then((features) => {
    // Only an object is an answer (as ng-base): a 200 with a proxy's HTML page counts as a failure
    if (features === null || typeof features !== 'object' || Array.isArray(features)) {
      return forget();
    }
    const jwt = (features as Record<string, unknown>).jwt;
    return typeof jwt === 'boolean' ? jwt : undefined;
  }, forget);
  ltJwtServed = noted;
  void noted.then((served) => {
    // Only the latest request decides, also when an earlier one answers after it
    if (ltJwtServed === noted) {
      ltJwtServedValue = served;
      ltJwtServedAnswered = true;
    }
  });
}

/**
 * Learn the `jwt` flag from features an SSR render already fetched.
 *
 * A page that awaits `fetchFeatures()` on the server (nuxt-base-starter's register page, against a
 * hydration mismatch) sends them in the payload, and the client then fetches none of its own: without
 * this, the tab would have to ask `/features` again before its first JWT request. Taken only while
 * nothing in this tab was noted yet, so a second `useLtAuth()` call never replaces a features request
 * still in flight, and a later live answer wins.
 *
 * INTERNAL — called by `useLtAuth()` on the client. Not part of the public API.
 */
export function noteLtJwtServedByPayload(features: Record<string, unknown>): void {
  if (import.meta.client && !ltJwtServed) {
    noteLtJwtServedBy(Promise.resolve(features));
  }
}

/**
 * Whether the API said `jwt: false` in the last features answer this tab has (synchronous; `false`
 * while nothing was answered yet). `validateSession()` uses it so a page load does not put back the
 * JWT mode that the answer just ended (see `useLtAuth()`, the stale-JWT cleanup).
 *
 * INTERNAL — not part of the public API.
 */
export function isLtJwtUnserved(): boolean {
  return import.meta.client && ltJwtServedValue === false;
}

/**
 * Whether the API answered `/features` in this tab without `jwt: true` (synchronous; `false` while no
 * answer came, after a failed request too). Only then can a `get-session` without a bearer prove the
 * session cookie: with JWTs on, nest-server also takes a valid `lt-jwt-token` cookie as the credential
 * when no bearer comes (`core-better-auth.middleware.ts`, "Strategy 2"). The 401 interceptor's switch
 * to the session cookie (`goOnOnSessionCookie()`) asks it first.
 *
 * INTERNAL — not part of the public API.
 */
export function isLtJwtWithheldByAnswer(): boolean {
  return import.meta.client && ltJwtServedAnswered && ltJwtServedValue !== true;
}

/**
 * Whether the API hands out JWTs (client only, since 4.1.0): `true` only when `/features` said
 * `jwt: true`. Waits for a features request already on its way; with none noted in this tab (a
 * project that uses `ltAuthFetch` without `useLtAuth()`, or a JWT request that runs first) it asks
 * `/features` itself, once, and again after a failed request. ng-base decides the same way
 * (`apiServesJwt()`).
 */
async function ltApiServesJwt(basePath?: string): Promise<boolean> {
  if (!ltJwtServed) {
    noteLtJwtServedBy(
      fetch(`${getLtApiBase(basePath)}/features`, { method: 'GET' }).then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(`GET /features answered ${response.status}`)),
      ),
    );
  }
  return (await ltJwtServed) === true;
}

/**
 * Forget what any features request said about JWT.
 *
 * INTERNAL — test-only. Module-scope state survives every test in a file that does not call
 * `vi.resetModules()`. Production code must never call this.
 */
export function resetLtJwtServedState(): void {
  ltJwtServed = undefined;
  ltJwtServedValue = undefined;
  ltJwtServedAnswered = false;
}

/**
 * Warn once that an API reporting `jwt: true` does not hand out a JWT. Up to 4.0.12 such a failure
 * was swallowed: the client stayed on the session cookie, and a stage whose `/token` answered 500 for
 * two months behaved unlike production without anybody noticing. 401 and 403 stay silent: the
 * session is simply gone, which the caller handles.
 */
function warnLtJwtUnavailable(detail: string): void {
  warnOnce(
    'jwt-unavailable',
    `[LtAuth] The API reports jwt: true in /features, but GET /token ${detail}. The app stays on the session cookie; check betterAuth.jwt and the /token route of the API.`,
  );
}

/**
 * `GET <auth>/token` with the session cookie: a fresh JWT, or `null` (refused, not JWT-shaped,
 * offline, or an API whose `/features` did not say `jwt: true`, see {@link noteLtJwtServedBy}).
 *
 * INTERNAL — the one place a JWT is fetched: {@link attemptLtJwtSwitch}, the 401 recovery of
 * {@link createLtAuthFetch} and `useLtAuth().switchToJwtMode()` all go through it. Not part of the
 * public API (absent from the barrels and auto-imports).
 *
 * Browser only: on the server it answers `null` without a request (since 4.0.12, as ng-base's
 * `mintJwt()`). There the request would carry no cookie, so it could never succeed, and it would
 * count in Better Auth's rate-limit bucket that every SSR request shares (see
 * {@link createLtAuthFetchFor}, 4.).
 *
 * @param basePath - The auth API base path; `auth.basePath` from the runtime config when omitted
 */
export async function requestLtJwt(basePath?: string): Promise<null | string> {
  if (import.meta.server) {
    return null;
  }
  const epoch = ltSignOutEpoch;
  if (!(await ltApiServesJwt(basePath))) {
    return null;
  }
  try {
    const response = await fetch(`${getLtApiBase(basePath)}/token`, {
      credentials: 'include',
      method: 'GET',
    });
    if (!response.ok) {
      if (response.status !== 401 && response.status !== 403) {
        warnLtJwtUnavailable(`answered ${response.status}`);
      }
      return null;
    }
    const data = (await response.json()) as null | { token?: unknown };
    const token = data?.token;
    if (!isLtJwtShaped(token)) {
      warnLtJwtUnavailable('answered without a JWT');
      return null;
    }
    // A JWT of a session that ended while it was on its way is stored by no caller (see ltSignOutEpoch)
    return epoch === ltSignOutEpoch ? token : null;
  } catch {
    warnLtJwtUnavailable('could not be read (network, CORS or no JSON)');
    return null;
  }
}

/**
 * Attempt to switch to JWT mode by fetching a token
 *
 * @param basePath - The auth API base path; `auth.basePath` from the runtime config when omitted
 */
export async function attemptLtJwtSwitch(basePath?: string): Promise<boolean> {
  const token = await requestLtJwt(basePath);
  if (!token) {
    return false;
  }
  ltCookieAuthFetchState.adoptJwt(token);
  console.debug('[LtAuth] Switched to JWT mode');
  return true;
}

/**
 * Check if user is authenticated (has auth-state with user)
 */
export function isLtAuthenticated(): boolean {
  if (import.meta.server) return false;

  // Duplicate-tolerant read: true when ANY auth-state cookie carries a user,
  // so a stale `{ user: null }` twin can't mask a valid session.
  return !!resolveLtAuthState(document.cookie)?.user;
}

// =============================================================================
// Tenant Header (nest-server multi-tenancy, opt-in via `ltExtensions.tenant`)
// =============================================================================
//
// Here and not in a module of its own: `ltAuthFetch` below adds the header, and the helpers need
// the URL and cookie functions above, so a separate module would import this one and be imported
// by it. `useLtTenant()` builds on these.

/** The tenant configuration, or `null` when the tenant context is off (or no runtime config exists). */
export function getLtTenantConfig(): LtTenantRuntimeConfig | null {
  try {
    const tenant = (useLtRuntimeConfig().public as Record<string, any>)?.ltExtensions?.tenant as LtTenantRuntimeConfig | undefined;
    return tenant?.enabled ? tenant : null;
  } catch {
    return null;
  }
}

/**
 * Name of the cookie that keeps the selected tenant: a configured name other than the default
 * wins, otherwise `<prefix>-tenant` with `NUXT_PUBLIC_COOKIE_PREFIX`, otherwise `lt-tenant`, the
 * same rule as {@link getLtAuthCookieNames}.
 */
export function getLtTenantCookieName(config: LtTenantRuntimeConfig | null = getLtTenantConfig()): string {
  const configured = config?.cookieName;
  if (configured && configured !== LT_TENANT_COOKIE_DEFAULT) {
    return configured;
  }
  try {
    const prefix = resolveLtCookiePrefix(useLtRuntimeConfig().public as Record<string, any>);
    return prefix ? `${prefix}-tenant` : LT_TENANT_COOKIE_DEFAULT;
  } catch {
    return LT_TENANT_COOKIE_DEFAULT;
  }
}

/** A stored tenant selection, or `null` for anything else (the cookie is client-writable). */
export function toLtTenantSelection(value: unknown): LtTenantSelection | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const { id, name, userId } = value as Record<string, unknown>;
  if (typeof id !== 'string' || !id || typeof userId !== 'string' || !userId) {
    return null;
  }
  return typeof name === 'string' ? { id, name, userId } : { id, userId };
}

/** The tenant selection in a `Cookie` header / `document.cookie` string, or `null`. */
export function readLtTenantSelection(cookieString: string, cookieName: string = getLtTenantCookieName()): LtTenantSelection | null {
  const prefix = `${cookieName}=`;
  for (const entry of (cookieString || '').split('; ')) {
    if (!entry.startsWith(prefix)) continue;
    try {
      const selection = toLtTenantSelection(JSON.parse(decodeURIComponent(entry.slice(prefix.length))));
      if (selection) {
        return selection;
      }
    } catch {
      // Skip malformed cookie entries
    }
  }
  return null;
}

/**
 * The selected tenant of the signed-in user, read from the browser cookies. `null` on the server
 * (the module scope is shared across requests there), without a signed-in user, and for a
 * selection another user made.
 */
export function getLtTenantId(config: LtTenantRuntimeConfig | null = getLtTenantConfig()): null | string {
  if (!import.meta.client || !config) {
    return null;
  }
  const selection = readLtTenantSelection(document.cookie, getLtTenantCookieName(config));
  const userId = resolveLtAuthState(document.cookie)?.user?.id;
  return selection && userId !== undefined && userId !== null && String(userId) === selection.userId ? selection.id : null;
}

/**
 * Whether the tenant header belongs on a request to `url`: under the API base (as
 * {@link buildLtApiUrl} builds it), but not
 *
 * - Better-Auth's own routes (`auth.basePath`): nest-server validates a header it finds there, so a
 *   tenant the user is no longer a member of would fail the session check itself;
 * - offline sync (`sync.basePath`, when sync is on): the engine sends the tenant of the data's own
 *   scope, and a change made under one tenant must never go out under another;
 * - `mineEndpoint`, which lists the tenants without one.
 */
export function isLtTenantScopedUrl(url: string, config: LtTenantRuntimeConfig | null = getLtTenantConfig()): boolean {
  if (!config || !url) {
    return false;
  }
  try {
    const { baseUrl } = resolveLtApiBaseUrl();
    if (!baseUrl) {
      return false;
    }
    let target = url.split(/[?#]/, 1)[0]!;
    // An absolute URL on the app's own origin (the dev proxy's base is the relative `/api`)
    const origin = import.meta.client ? globalThis.location?.origin : undefined;
    if (origin && !baseUrl.startsWith(origin) && target.startsWith(`${origin}/`)) {
      target = target.slice(origin.length);
    }
    if (target !== baseUrl && !target.startsWith(`${baseUrl}/`)) {
      return false;
    }
    const path = target.slice(baseUrl.length) || '/';
    const within = (base: string | undefined): boolean => {
      const bare = (base || '').replace(/\/+$/, '');
      return !!bare && (path === bare || path.startsWith(`${bare}/`));
    };
    const pub = (useLtRuntimeConfig().public as Record<string, any>)?.ltExtensions;
    if (within(pub?.auth?.basePath || '/iam')) {
      return false;
    }
    if (pub?.sync?.enabled && within(pub.sync.basePath || '/sync')) {
      return false;
    }
    return path.replace(/\/+$/, '') !== config.mineEndpoint.replace(/\/+$/, '');
  } catch {
    return false;
  }
}

/**
 * `{ [headerName]: tenantId }` for a request to `url`, or `{}`: when the tenant context is off, on
 * the server, without a selection of the signed-in user, or for a URL the header does not belong on
 * (see {@link isLtTenantScopedUrl}).
 */
export function getLtTenantHeaderFor(url: string): Record<string, string> {
  const config = getLtTenantConfig();
  if (!config || !isLtTenantScopedUrl(url, config)) {
    return {};
  }
  const tenantId = getLtTenantId(config);
  return tenantId ? { [config.headerName]: tenantId } : {};
}

/** Add the tenant header for `url` to `headers`, never replacing one the caller set (in any spelling). */
export function applyLtTenantHeader(url: string, headers: Headers): void {
  for (const [name, value] of Object.entries(getLtTenantHeaderFor(url))) {
    if (!headers.has(name)) {
      headers.set(name, value);
    }
  }
}

/**
 * Delete the tenant cookie (client only), for a sign-out that should forget the tenant as well.
 * `useLtAuth().signOut()` keeps it since 4.0.9 (see {@link keepLtTenantIdOnly}). Not needed for
 * correctness: a selection counts only for the user who made it.
 */
export function clearLtTenant(): void {
  if (!import.meta.client) return;
  const name = getLtTenantCookieName();
  const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax${secure}`;
}

/**
 * Keep the tenant selection over a sign-out, without the tenant's name (client only, since 4.0.9).
 *
 * `useLtAuth().signOut()` calls it. The same user signing in again works in the tenant they had
 * selected: deleting it put them silently into the first tenant of their list, with no notice
 * (nothing was replaced), where a new record could end up in the wrong tenant. The selection
 * counts only for the user who made it (`userId`), so another account on the device starts in its
 * own first tenant. The name is left out, so the device keeps only the two ids; `load()` writes it
 * back. Internal: not exported from `/lib`.
 */
export function keepLtTenantIdOnly(): void {
  if (!import.meta.client) return;
  const name = getLtTenantCookieName();
  const selection = readLtTenantSelection(document.cookie, name);
  if (!selection || selection.name === undefined) return;
  const secure = globalThis.location?.protocol === 'https:' ? '; secure' : '';
  const kept = encodeURIComponent(JSON.stringify({ id: selection.id, userId: selection.userId }));
  document.cookie = `${name}=${kept}; path=/; max-age=${LT_TENANT_COOKIE_MAX_AGE}; samesite=lax${secure}`;
}

// =============================================================================
// Authenticated Fetch
// =============================================================================

/**
 * Paths that need the session cookie even in JWT mode, for a fetch that otherwise omits cookies
 * there (`cookiesInJwtMode: 'auth-paths'`, which `useLtAuth().fetchWithAuth` uses).
 *
 * Better-Auth's Passkey and 2FA operations need the session cookie for challenge/verification
 * token handling.
 *
 * `/get-session` belongs here for a different reason: it reads the session COOKIE and nothing
 * else. The JWT handed out by `/token` is not a session token, so a bearer-only request does not
 * fail loudly — Better Auth answers `200` with a `null` body, exactly as it would for a signed-out
 * visitor. Callers that probe this endpoint to find out whether a session is still alive (the auth
 * interceptor does, before logging anyone out) would read that as "session is dead" for every
 * authenticated user in JWT mode, and a single 401 from a mere permission error would end the
 * session. That was effectively every user: each successful login pre-fetches a JWT, and
 * `switchToJwtMode()` flips `authMode` to `'jwt'` when it succeeds.
 */
const LT_PATHS_REQUIRING_COOKIES = ['/passkey/', '/two-factor/', '/2fa/', '/get-session'];

/** Whether `url` needs the session cookie even in JWT mode (see {@link LT_PATHS_REQUIRING_COOKIES}). */
function ltUrlRequiresCookies(url: string): boolean {
  return LT_PATHS_REQUIRING_COOKIES.some((path) => url.includes(path));
}

/** The path of an absolute or relative URL (`https://api.example.com/iam/x?y` → `/iam/x`). */
function ltUrlPath(url: string): string {
  try {
    return new URL(url, 'http://lt.invalid').pathname;
  } catch {
    return url;
  }
}

/**
 * Whether `url` is one of Better-Auth's own routes (under the auth API base, e.g. `/iam/sign-in/email`).
 *
 * Compared by path: behind the dev proxy the auth base is the relative `/api/iam`, while the
 * Better-Auth client, built without a baseURL, sends absolute URLs on `window.location.origin`.
 */
function isLtAuthRoute(url: string, basePath?: string): boolean {
  const base = ltUrlPath(getLtApiBase(basePath)).replace(/\/+$/, '');
  const path = ltUrlPath(url);
  return path === base || path.startsWith(`${base}/`);
}

/**
 * Where a caller of the authenticated fetch keeps its auth mode and its JWT.
 *
 * INTERNAL — `useLtAuth()` hands in its own `useCookie` refs, so its `fetchWithAuth` reads and
 * writes what the composable shows; every other caller uses the browser cookies. Not part of the
 * public API.
 */
export interface LtAuthFetchState {
  /** Store a freshly fetched JWT and switch to JWT mode. */
  adoptJwt: (token: string) => void;
  isAuthenticated: () => boolean;
  jwtToken: () => null | string;
  mode: () => LtAuthMode;
}

/** INTERNAL — options of {@link createLtAuthFetchFor}. */
export interface LtAuthFetchOptions {
  /** The auth API base path for the JWT; `auth.basePath` from the runtime config when omitted. */
  basePath?: string;
  /**
   * Cookies in JWT mode. `'always'` (default): the session cookie rides along, and nest-server
   * (>= 11.13.1) falls back to it when the bearer fails; Better-Auth's own routes read the session
   * from it. `'auth-paths'`: only {@link LT_PATHS_REQUIRING_COOKIES} get it, as in
   * `useLtAuth().fetchWithAuth` (and ng-base's auth fetch).
   */
  cookiesInJwtMode?: 'always' | 'auth-paths';
  state: LtAuthFetchState;
}

/** The auth state in the browser cookies: what `ltAuthFetch` and the Better-Auth client use. */
const ltCookieAuthFetchState: LtAuthFetchState = {
  adoptJwt: (token) => {
    setLtJwtToken(token);
    setLtAuthMode('jwt');
  },
  isAuthenticated: isLtAuthenticated,
  jwtToken: getLtJwtToken,
  mode: getLtAuthMode,
};

/**
 * Whether `validateSession()` signed the cached user out on this page load because get-session
 * confirmed there was no session (client only, since 4.0.7). The visitor may still be on a protected
 * page then; the 401 interceptor reads this so the next 401 still leads to the login page, as it did
 * for the cached user up to 4.0.5. `setUser()` and `clearUser()` reset it. Internal: not exported
 * from `/lib`.
 */
let ltSignedOutAtValidation = false;

/** @internal See {@link ltSignedOutAtValidation}. */
export function setLtSignedOutAtValidation(value: boolean): void {
  ltSignedOutAtValidation = value;
}

/** @internal See {@link ltSignedOutAtValidation}. */
export function isLtSignedOutAtValidation(): boolean {
  return ltSignedOutAtValidation;
}

/**
 * In-flight JWT fetch after a 401 (client only), shared by every authenticated fetch, so a burst of
 * parallel 401s costs one `/token` request: the switch from cookie to JWT and the renewal of an
 * expired JWT alike. Resolves to the token itself, which each caller then stores where it keeps its
 * own (see {@link LtAuthFetchState.adoptJwt}). On the server nothing is fetched (since 4.0.12):
 * {@link createLtAuthFetchFor} hands a server-side 401 back before it gets here, and
 * {@link requestLtJwt} answers `null` there. The server branch below stays so that, should those
 * guards ever be lost, the module scope every SSR request shares never hands one request another's
 * token through a shared promise.
 */
let ltJwtAfter401: null | Promise<null | string> = null;

function requestLtJwtAfter401(basePath?: string): Promise<null | string> {
  if (!import.meta.client) {
    return requestLtJwt(basePath);
  }
  if (!ltJwtAfter401) {
    ltJwtAfter401 = requestLtJwt(basePath).finally(() => {
      ltJwtAfter401 = null;
    });
  }
  return ltJwtAfter401;
}

/**
 * The authenticated fetch, one implementation for every caller.
 *
 * INTERNAL — `useLtAuth().fetchWithAuth` builds itself from it with its own state; everyone else
 * uses {@link createLtAuthFetch} / {@link ltAuthFetch}. Not part of the public API.
 *
 * 1. JWT mode adds `Authorization: Bearer <jwt>`; cookies follow `cookiesInJwtMode`.
 * 2. A 401 while signed in fetches a JWT once (shared by the burst, see {@link requestLtJwtAfter401})
 *    and retries the request once with it. In cookie mode that is the switch to JWT; in JWT mode the
 *    bearer was most likely expired: the JWT lives 15 minutes, the session behind it 7 days, and
 *    nothing renews it while the user works.
 * 3. A 401 that survives the fresh token, or one no token can be fetched for, reaches the caller
 *    unchanged. So does a 401 in JWT mode that the bearer did not cause: with `'auth-paths'` on a
 *    cookie-bound path (the cookie failed there), with `'always'` on Better-Auth's own routes, where
 *    the cookie rides along anyway and a 401 is the flow's verdict. A wrong password or 2FA code
 *    sent a second time would count twice against the rate limit.
 * 4. On the server a 401 reaches the caller unchanged, without the retry (since 4.0.12, as ng-base's
 *    `recoverFrom401()`). `isAuthenticated` reads `lt-auth-state` during SSR too, and that cookie can
 *    be forged; up to 4.0.11 `useLtAuth().fetchWithAuth()` then asked `<auth>/token` from the app
 *    server. Nothing forwards the visitor's cookies to that request, so it never succeeded: it only
 *    counted in Better Auth's rate-limit bucket per path, which every SSR request shares (README,
 *    "SSR requests reach the API with the app server's address…"). {@link requestLtJwt} refuses on
 *    the server as well, so the retry stays off when one of the two guards is lost.
 */
export function createLtAuthFetchFor(options: LtAuthFetchOptions) {
  const { basePath, cookiesInJwtMode = 'always', state } = options;
  const credentialsFor = (url: string, jwtMode: boolean): RequestCredentials => (jwtMode && cookiesInJwtMode === 'auth-paths' && !ltUrlRequiresCookies(url) ? 'omit' : 'include');
  /** Whether a 401 in JWT mode can be the bearer's fault, so a fresh token may fix it (see 3. above). */
  const bearerMayHaveFailed = (url: string): boolean => (cookiesInJwtMode === 'auth-paths' ? !ltUrlRequiresCookies(url) : !isLtAuthRoute(url, basePath));

  return async function ltAuthFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const jwtMode = state.mode() === 'jwt';
    const headers = new Headers(init?.headers);
    // The tenant of the signed-in user, when the tenant context is on (`ltExtensions.tenant`)
    applyLtTenantHeader(url, headers);
    const sentToken = jwtMode ? state.jwtToken() : null;
    if (sentToken) {
      headers.set('Authorization', `Bearer ${sentToken}`);
    }

    const response = await fetch(input, { ...init, credentials: credentialsFor(url, jwtMode), headers });

    if (response.status !== 401 || !state.isAuthenticated()) {
      return response;
    }
    // No JWT retry during SSR: the `/token` request carries no cookie there (see 4. above)
    if (import.meta.server) {
      return response;
    }
    if (jwtMode && !bearerMayHaveFailed(url)) {
      return response;
    }
    if (!jwtMode) {
      console.debug('[LtAuth] Cookie auth failed, attempting JWT fallback...');
    }

    const token = await requestLtJwtAfter401(basePath);
    if (!token) {
      return response;
    }
    state.adoptJwt(token);
    const retryHeaders = new Headers(headers);
    retryHeaders.set('Authorization', `Bearer ${token}`);
    return fetch(input, { ...init, credentials: credentialsFor(url, true), headers: retryHeaders });
  };
}

/**
 * Custom fetch function that handles Cookie/JWT dual-mode authentication
 *
 * This function:
 * 1. Always sends the cookies (`credentials: 'include'`)
 * 2. In JWT mode: Adds the Authorization header
 * 3. On 401 while signed in: fetches a JWT once (cookie mode: switch to JWT; JWT mode: renew the
 *    expired one) and retries the request once
 *
 * @param basePath - The auth API base path for the JWT; `auth.basePath` from the runtime config when omitted
 */
export function createLtAuthFetch(basePath?: string) {
  return createLtAuthFetchFor({ basePath, state: ltCookieAuthFetchState });
}

/** Default auth fetch; fetches its JWT from `auth.basePath` (default `/iam`). */
export const ltAuthFetch = createLtAuthFetch();
