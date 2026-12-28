import { ServerResponse } from 'node:http';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { compressHtml, hasSecretCookie, isCompressiblePage, pickHtmlEncoding, varyByEncoding } from '../src/runtime/server/lib/html-compression';
import { isNodeServerPreset } from '../src/runtime/server/lib/node-server-preset';

/**
 * Compression of server-rendered pages.
 *
 * The dangerous failures are silent ones: a body in an encoding the client refused cannot be read
 * at all, and a compressed page with a visitor's data can leak it through its size (BREACH). The
 * built server is exercised by `check:consumer`.
 */

const runtime = vi.hoisted(() => ({ config: {} as Record<string, unknown> }));

vi.mock('#imports', () => ({
  getRequestHeader: (event: any, name: string) => event.node.req.headers[name],
  getResponseHeader: (event: any, name: string) => event.headers[name],
  removeResponseHeader: (event: any, name: string) => delete event.headers[name],
  setResponseHeader: (event: any, name: string, value: string) => (event.headers[name] = value),
  useRuntimeConfig: () => runtime.config,
}));

const PAGE = `<!DOCTYPE html><p>${'Müller & Söhne – Größe³ '.repeat(200)}</p>`;
const state = (user: unknown) => encodeURIComponent(JSON.stringify({ authMode: 'cookie', user }));

describe('pickHtmlEncoding', () => {
  it.each([
    ['gzip, deflate, br, zstd', 'br'],
    ['gzip, deflate', 'gzip'],
    ['br;q=0, gzip', 'gzip'],
    ['br;q=0, gzip;q=0', null],
    ['br;q=0, *', 'gzip'],
    ['*', 'br'],
    ['*;q=0', null],
    ['identity', null],
    ['br;q=x', null],
    ['', null],
    [undefined, null],
  ])('answers %j with %j', (accept, expected) => {
    expect(pickHtmlEncoding(accept)).toBe(expected);
  });
});

describe('hasSecretCookie', () => {
  it.each([
    'iam.session_token=x',
    '__Secure-better-auth.session_token=x',
    'theme=dark; token=x',
    'lt-jwt-token=x',
    'connect.sid=x',
    'XSRF-TOKEN=x',
    `lt-auth-state=${state({ id: '1' })}`,
    // `cookieNames.state` may be anything: the content decides
    `visitor=${state({ id: '1' })}`,
    // two auth-state cookies: the one with a user counts
    `lt-auth-state=${state(null)}; lt-auth-state=${state({ id: '1' })}`,
    'lt-auth-state=broken',
  ])('sees a visitor in %s', (cookie) => {
    expect(hasSecretCookie(cookie)).toBe(true);
  });

  it.each([undefined, '', 'theme=light; consent=1', 'side=left', 'token=', `lt-auth-state=${state(null)}`])('sees nobody in %s', (cookie) => {
    expect(hasSecretCookie(cookie)).toBe(false);
  });
});

describe('isCompressiblePage', () => {
  it.each(['/', '/profile?q=x', '/shops?postcode=57482', '/apparate', '/de/impressum', '/de'])('compresses the public page %s', (url) => {
    expect(isCompressiblePage({ url })).toBe(true);
  });

  it.each(['/app', '/app?x=1', '/APP/orders', '/%61pp/orders', '/admin/users', '/auth/login', '/de/auth/login', '/en-GB/app'])('leaves the area %s alone', (url) => {
    expect(isCompressiblePage({ url })).toBe(false);
  });

  it.each(['/invite?token=x', '/callback?state=1&code=x', '/x?resetToken=x'])('leaves %s alone, the link carries a secret', (url) => {
    expect(isCompressiblePage({ url })).toBe(false);
  });

  it('adds the areas of the project, written with or without slashes', () => {
    for (const excludePaths of [['/account'], ['account/']]) {
      expect(isCompressiblePage({ excludePaths, url: '/account/data' })).toBe(false);
      expect(isCompressiblePage({ excludePaths, url: '/accounting' })).toBe(true);
      expect(isCompressiblePage({ excludePaths, url: '/app' })).toBe(false);
    }
  });

  it('looks below app.baseURL', () => {
    expect(isCompressiblePage({ baseURL: '/portal/', url: '/portal/app/x' })).toBe(false);
    expect(isCompressiblePage({ baseURL: '/portal/', url: '/portal/news' })).toBe(true);
  });

  it('leaves a public page alone for a signed-in visitor', () => {
    expect(isCompressiblePage({ cookie: 'iam.session_token=x', url: '/' })).toBe(false);
    expect(isCompressiblePage({ authorization: 'Bearer x', url: '/' })).toBe(false);
  });
});

describe('compressHtml', () => {
  it('returns the same page after decoding, umlauts included', async () => {
    expect(brotliDecompressSync((await compressHtml(PAGE, 'br'))!).toString('utf8')).toBe(PAGE);
    expect(gunzipSync((await compressHtml(PAGE, 'gzip'))!).toString('utf8')).toBe(PAGE);
  });

  it('leaves a tiny page alone', async () => {
    expect(await compressHtml('<p>x</p>', 'br')).toBeNull();
  });
});

describe('varyByEncoding', () => {
  it.each([
    [undefined, 'Accept-Encoding'],
    ['Cookie', 'Cookie, Accept-Encoding'],
    ['accept-encoding', 'accept-encoding'],
    ['*', '*'],
  ])('extends %j to %j', (vary, expected) => {
    expect(varyByEncoding(vary)).toBe(expected);
  });
});

describe('isNodeServerPreset', () => {
  it('accepts the Node servers and nothing else', () => {
    expect(['node-server', 'node_server', 'node-cluster', 'node-listener'].every(isNodeServerPreset)).toBe(true);
    expect(['static', 'vercel', 'aws-lambda', 'cloudflare-module', '', undefined].some(isNodeServerPreset)).toBe(false);
  });
});

describe('plugin', () => {
  type Hook = (event: any, response: { body?: unknown }) => Promise<void>;
  let hook: Hook;

  async function answer(options: { body?: unknown; headers?: Record<string, string>; internal?: boolean; request?: Record<string, string>; url?: string } = {}) {
    const headers: Record<string, string> = { 'content-type': 'text/html;charset=utf-8', ...options.headers };
    const res = options.internal ? {} : Object.create(ServerResponse.prototype);
    const response = { body: options.body ?? PAGE };
    await hook({ headers, node: { req: { headers: options.request ?? { 'accept-encoding': 'br' }, originalUrl: options.url ?? '/' }, res }, path: '/' }, response);
    return { body: response.body, headers };
  }

  beforeEach(async () => {
    runtime.config = { app: { baseURL: '/' }, ltExtensions: { htmlCompression: { enabled: true, excludePaths: ['/account'] } } };
    // Not a literal: the file belongs to the Nitro type context (tsconfig.server.json), not to this one
    const file = '../src/runtime/server/plugins/html-compression.ts';
    const plugin = (await import(/* @vite-ignore */ file)).default;
    plugin({ hooks: { hook: (_name: string, handler: Hook) => (hook = handler) } });
  });

  it('compresses a public page and says so', async () => {
    const { body, headers } = await answer({ headers: { 'content-length': '9' } });
    expect(headers).toMatchObject({ 'content-encoding': 'br', vary: 'Accept-Encoding' });
    expect(headers).not.toHaveProperty('content-length');
    expect(brotliDecompressSync(body as Buffer).toString('utf8')).toBe(PAGE);
  });

  it.each([
    ['the area behind the login', { url: '/app/orders' }],
    ['an area of the project', { url: '/account' }],
    ['a client without compression', { request: {} }],
    ['an answer that is no page', { headers: { 'content-type': 'application/json' } }],
    ['an answer that is already encoded', { headers: { 'content-encoding': 'gzip' } }],
    ['an answer that forbids it', { headers: { 'cache-control': 'public, no-transform' } }],
    ['an internal request, whose caller reads text', { internal: true }],
  ])('leaves %s as it is', async (_name, options) => {
    expect((await answer(options)).body).toBe(PAGE);
  });

  it('names the encoding in Vary for an uncompressed page too', async () => {
    expect((await answer({ request: {} })).headers.vary).toBe('Accept-Encoding');
    expect((await answer({ url: '/app' })).headers.vary).toBe('Accept-Encoding');
  });

  it('can be switched off at runtime', async () => {
    runtime.config = { app: { baseURL: '/' }, ltExtensions: { htmlCompression: { enabled: false } } };
    expect((await answer()).body).toBe(PAGE);
  });
});
