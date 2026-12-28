/**
 * Test-only stub of Nuxt's virtual `#imports` module.
 *
 * The stub exposes the small surface used by `auth-state.ts` and the
 * `useLtAuth()` composable so unit tests can import runtime sources directly
 * without spinning up a Nuxt context. The runtimeConfig store is mutable, so
 * each test can configure it via `setStubRuntimeConfig()` and reset it via
 * `resetStubRuntimeConfig()` (called in `beforeEach`).
 *
 * Reactive primitives (`ref`, `computed`, `watch`) are re-exported from `vue`
 * — that's what the real `#imports` resolves to in production. The
 * Nuxt-specific helpers (`useCookie`, `useState`, `useNuxtApp`) are lightweight
 * stubs sufficient for unit testing.
 */

import { computed, getCurrentScope, onScopeDispose, reactive, readonly, ref, shallowReadonly, shallowRef, unref, watch, type Ref } from 'vue';

interface StubRuntimeConfig {
  app?: Record<string, unknown>;
  public: Record<string, any>;
  [key: string]: any;
}

let runtimeConfig: StubRuntimeConfig = { public: {} };

// When set, `useRuntimeConfig()` throws — lets tests exercise the documented
// "swallow errors" contracts (buildLtApiUrl catch, the lt-config-check plugin
// catch, getLtAuthCookieNames catch) that are otherwise unreachable because the
// stub never fails. Reset alongside the config.
let runtimeConfigError: Error | null = null;

// Per-test isolated stores. Reset via the helpers below.
const cookieRefs = new Map<string, Ref<unknown>>();
const stateRefs = new Map<string, Ref<unknown>>();

export function setStubRuntimeConfig(next: StubRuntimeConfig): void {
  runtimeConfig = next;
}

export function resetStubRuntimeConfig(): void {
  runtimeConfig = { public: {} };
  runtimeConfigError = null;
}

/** Make the next `useRuntimeConfig()` calls throw, simulating a missing Nuxt context. */
export function setStubRuntimeConfigThrows(error: Error = new Error('no runtime config')): void {
  runtimeConfigError = error;
}

// When set, `useCookie` behaves like Nuxt's client implementation: every call
// returns its OWN ref, seeded from `document.cookie`. Nuxt brings the other refs
// of the same name up to date only on a later task (cookieStore / BroadcastChannel),
// so code that writes one `useLtAuth()` instance's ref and reads another's in the
// same tick sees the stale value. The shared-ref default hides exactly that.
let cookieRefsPerCall = false;

/** Give every `useCookie()` call its own ref, as Nuxt does on the client. Reset by `resetStubReactiveStores()`. */
export function setStubCookieRefsPerCall(enabled: boolean): void {
  cookieRefsPerCall = enabled;
}

/** Reset the in-memory cookie / state ref stores (and the Nuxt app object) between tests. */
export function resetStubReactiveStores(): void {
  cookieRefs.clear();
  stateRefs.clear();
  cookieRefsPerCall = false;
  nuxtAppStub = {};
  ltListAppConfig = undefined;
  refreshNuxtDataCalls.length = 0;
}

export function useRuntimeConfig(): StubRuntimeConfig {
  if (runtimeConfigError) {
    throw runtimeConfigError;
  }
  return runtimeConfig;
}

/**
 * Minimal `defineNuxtPlugin` stub — a pass-through that returns the setup
 * function unchanged, so a test can import a plugin's default export and invoke
 * it directly (the real Nuxt wrapper adds lifecycle metadata the unit test does
 * not need). Mirrors how `#imports` resolves `defineNuxtPlugin` in production.
 */
export function defineNuxtPlugin<T extends (...args: any[]) => any>(setup: T): T {
  return setup;
}

/**
 * Minimal `defineNuxtRouteMiddleware` stub — a pass-through like `defineNuxtPlugin`, so a test
 * can call a middleware's default export with a route object.
 */
export function defineNuxtRouteMiddleware<T extends (...args: any[]) => any>(middleware: T): T {
  return middleware;
}

/**
 * Minimal `navigateTo` stub — returns a marker instead of navigating, so a test asserts the
 * redirect target from the middleware's return value.
 */
export function navigateTo(to: string): { navigateTo: string } {
  return { navigateTo: to };
}

// Mutable store for the SSR request-headers stub so tests can simulate the
// server-side raw `Cookie` header read (use-lt-auth.ts `resolvedAuthState`).
let requestHeaders: Record<string, string> = {};

export function setStubRequestHeaders(next: Record<string, string>): void {
  requestHeaders = next;
}

export function resetStubRequestHeaders(): void {
  requestHeaders = {};
}

/**
 * Minimal `useRequestHeaders` stub. Production code calls this (server-only) to
 * read the raw `Cookie` header for duplicate-tolerant SSR auth resolution.
 * Returns only the requested keys, mirroring Nuxt's signature.
 */
export function useRequestHeaders(keys?: string[]): Record<string, string> {
  if (!keys) {
    return { ...requestHeaders };
  }
  const picked: Record<string, string> = {};
  for (const key of keys) {
    if (requestHeaders[key] !== undefined) {
      picked[key] = requestHeaders[key];
    }
  }
  return picked;
}

/**
 * Minimal `useCookie` stub. Returns a cached reactive ref keyed by name so
 * repeated calls within the same composable hand back the same handle. The
 * stub does not write through to `document.cookie` — production code does
 * that explicitly via `document.cookie = ...` for SSR-immediate sync, which
 * already runs in happy-dom and is what the tests assert against.
 */
export function useCookie<T = unknown>(name: string, _options?: Record<string, unknown>): Ref<T | null> {
  if (cookieRefsPerCall) {
    return ref(readDocumentCookie(name)) as Ref<T | null>;
  }
  let cookie = cookieRefs.get(name);
  if (!cookie) {
    cookie = ref<T | null>(null) as Ref<unknown>;
    cookieRefs.set(name, cookie);
  }
  return cookie as Ref<T | null>;
}

/** Decode a cookie the way Nuxt's `useCookie` does: URI-decode, then JSON if it parses, else the raw string. */
function readDocumentCookie(name: string): unknown {
  const raw = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  if (!raw) {
    return null;
  }
  const decoded = decodeURIComponent(raw);
  try {
    return JSON.parse(decoded);
  } catch {
    return decoded;
  }
}

/**
 * Minimal `useState` stub — caches a ref by key with the supplied initialiser.
 */
export function useState<T = unknown>(key: string, init?: () => T): Ref<T> {
  let state = stateRefs.get(key);
  if (!state) {
    state = ref(init ? init() : (undefined as unknown as T)) as Ref<unknown>;
    stateRefs.set(key, state);
  }
  return state as Ref<T>;
}

/**
 * Minimal `useNuxtApp` stub — an empty object so optional `$i18n` lookups fall
 * through to the German fallback path in `useTranslation()`. Like the real app
 * it is the same object for every call until `resetStubReactiveStores()`, so
 * per-app state keyed by it behaves as in Nuxt.
 */
let nuxtAppStub: Record<string, unknown> = {};

export function useNuxtApp(): Record<string, unknown> {
  return nuxtAppStub;
}

/** Calls of the `refreshNuxtData` stub, for assertions. Reset by `resetStubReactiveStores()`. */
export const refreshNuxtDataCalls: unknown[][] = [];

/** Minimal `refreshNuxtData` stub: records the call and resolves. */
export async function refreshNuxtData(...args: unknown[]): Promise<void> {
  refreshNuxtDataCalls.push(args);
}

let ltListAppConfig: Record<string, unknown> | undefined;

/** The project's `ltList` key of `app.config.ts`. Reset by `resetStubReactiveStores()`. */
export function setStubLtListAppConfig(next: Record<string, unknown>): void {
  ltListAppConfig = next;
}

/**
 * Minimal `useAppConfig` stub with the part of Nuxt UI's app config its runtime reads.
 * `useToast()` (Nuxt UI >= 4.13.0) calls it and takes `ui.icons.loading` for promise toasts.
 */
export function useAppConfig(): { ltList?: Record<string, unknown>; ui: { icons: Record<string, string> } } {
  return { ltList: ltListAppConfig, ui: { icons: { loading: 'i-lucide-loader-circle' } } };
}

export { computed, getCurrentScope, onScopeDispose, reactive, readonly, ref, shallowReadonly, shallowRef, unref, watch };
