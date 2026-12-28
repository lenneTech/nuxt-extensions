import type { H3Event } from '#imports';
import { getRequestHeader, getResponseHeader, removeResponseHeader, setResponseHeader, useRuntimeConfig } from '#imports';
import { ServerResponse } from 'node:http';

import { compressHtml, isCompressiblePage, pickHtmlEncoding, varyByEncoding } from '../lib/html-compression';

/**
 * Compresses the HTML of public pages. The decisions live in `../lib/html-compression.ts`.
 *
 * On `beforeResponse`, not on `render:response`:
 * - It runs after every `render:*` hook, so a plugin that edits the HTML as text still gets text.
 * - A route with `swr` / `isr` renders inside Nitro's cache, which removes `Accept-Encoding` and
 *   the cookies from the request and stores the body as JSON. Here the page has left the cache.
 *
 * Registered by the module for the Node server presets only, and never in development.
 */
export default (nitroApp: { hooks: { hook: (name: 'beforeResponse', handler: (event: H3Event, response: { body?: unknown }) => Promise<void>) => unknown } }) => {
  nitroApp.hooks.hook('beforeResponse', async (event, response) => {
    // Only what goes to a real socket. Nitro answers an internal request (`$fetch('/page')` in a
    // server route) through a mock response, and the caller reads the body without decoding it.
    if (typeof response.body !== 'string' || !(event.node.res instanceof ServerResponse)) return;
    if (!String(getResponseHeader(event, 'content-type') ?? '').includes('text/html') || getResponseHeader(event, 'content-encoding')) return;
    if (/no-transform/i.test(String(getResponseHeader(event, 'cache-control') ?? ''))) return;

    const config = useRuntimeConfig(event);
    // Typed here for the same reason as in `routes/security-txt.ts`.
    const options = (config.ltExtensions as { htmlCompression?: { enabled?: boolean; excludePaths?: string[] } } | undefined)?.htmlCompression;
    if (options?.enabled === false) return;

    const request = {
      authorization: getRequestHeader(event, 'authorization'),
      baseURL: config.app.baseURL,
      cookie: getRequestHeader(event, 'cookie'),
      excludePaths: Array.isArray(options?.excludePaths) ? options.excludePaths : [],
      // `event.path` is relative to the matched layer by now
      url: event.node.req.originalUrl || event.node.req.url || event.path,
    };
    // Said even where the page stays uncompressed: a shared cache must not hand out one visitor's
    // encoding to another.
    setResponseHeader(event, 'vary', varyByEncoding(getResponseHeader(event, 'vary')?.toString()));
    if (!isCompressiblePage(request)) return;
    const encoding = pickHtmlEncoding(getRequestHeader(event, 'accept-encoding'));
    if (!encoding) return;

    try {
      const compressed = await compressHtml(response.body, encoding);
      if (!compressed) return;
      response.body = compressed;
      setResponseHeader(event, 'content-encoding', encoding);
      removeResponseHeader(event, 'content-length');
    } catch (error) {
      // The uncompressed page is always correct
      console.error('[@lenne.tech/nuxt-extensions] A page is sent uncompressed:', error);
    }
  });
};
