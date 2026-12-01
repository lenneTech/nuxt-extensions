/**
 * Tenant header on every API request in the browser (`ltExtensions.tenant`).
 *
 * Wraps the native `globalThis.fetch`, not `$fetch`. In Nuxt 4 an app's `$fetch` (and the one
 * `useFetch` uses) is imported from `#build/fetch`, a constant taken when that module loads
 * (checked in 4.5.1, 4.6.4 and 4.7.0), so a wrapper assigned to `globalThis.$fetch` in a plugin
 * never sees those calls. That is why the first version of this plugin sent no header at all. ofetch resolves
 * `globalThis.fetch` on every call, so this wrapper reaches `$fetch`, `useFetch`, `ltAuthFetch` and
 * the AI streams alike. TUS uploads (XHR) add the header themselves.
 *
 * Browser only, on purpose: on the server the globals and the module scope are shared by every
 * request Nitro serves at once, and the tenant belongs to one of them. During SSR a request passes
 * `useLtTenant().headers` itself.
 */

import type { NuxtApp, ObjectPlugin, Plugin } from '#app';
import { defineNuxtPlugin } from '#imports';

import { applyLtTenantHeader, rememberLtClientRuntimeConfig } from '../lib/auth-state';

/** The URL of a `fetch` input, or `null` for something that is none. */
function ltFetchInputUrl(input: unknown): null | string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return null;
}

/**
 * The `init` of a `fetch` call with the tenant header added, or `init` unchanged when it does not
 * belong (see `isLtTenantScopedUrl`) or the caller set one. A `Request` input keeps its own headers.
 */
export function withLtTenantFetchInit(input: unknown, init: RequestInit | undefined): RequestInit | undefined {
  const url = ltFetchInputUrl(input);
  if (!url) {
    return init;
  }
  const requestHeaders = typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined;
  const headers = new Headers(init?.headers ?? requestHeaders);
  const before = [...headers.keys()].length;
  applyLtTenantHeader(url, headers);
  return [...headers.keys()].length === before ? init : { ...init, headers };
}

export default defineNuxtPlugin((nuxtApp: NuxtApp): void => {
  if (import.meta.server) return;

  // A safety net for requests decided where `useRuntimeConfig()` finds no app (see
  // `rememberLtClientRuntimeConfig`). Before the HMR guard, so a reload hands in the current config.
  rememberLtClientRuntimeConfig(nuxtApp.$config);

  // Guard against double-wrapping on HMR, as the auth interceptor does.
  const wrapMarker = '__ltTenantHeaderWrapped';
  if ((globalThis as any)[wrapMarker]) return;
  (globalThis as any)[wrapMarker] = true;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => originalFetch(input, withLtTenantFetchInit(input, init));
}) as Plugin & ObjectPlugin;
