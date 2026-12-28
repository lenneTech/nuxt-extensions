/**
 * Decides whether and how a server-rendered page is compressed.
 *
 * Nitro compresses only the built files (`nitro.compressPublicAssets`), and a reverse proxy often
 * compresses nothing, so the HTML of a page went out at full size. Pure functions, apart from the
 * compression itself; `server/plugins/html-compression.ts` is the adapter.
 *
 * ONLY PAGES WITHOUT A SECRET. The size of a compressed answer reveals whether a guessed text also
 * occurs in it (BREACH). A page for a signed-in visitor, or one opened through a link that carries
 * a token, goes out uncompressed. Every rule below errs on that side: a page wrongly left alone
 * costs bytes, a page wrongly compressed can leak.
 */
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

export type HtmlEncoding = 'br' | 'gzip';

/** Areas that are never compressed; `htmlCompression.excludePaths` adds to them. */
export const HTML_COMPRESSION_EXCLUDED_PATHS = ['/admin', '/app', '/auth'];

/** Below this size the overhead outweighs the saving. */
const MIN_BYTES = 1024;

/** Names of cookies that identify a visitor or carry a secret (session, JWT, CSRF token). */
const SECRET_COOKIE_NAME = /auth|csrf|jwt|sess|token|xsrf|(?:^|[._-])sid$/i;

/** Names of query parameters that carry a secret from a mail link or an OAuth redirect. */
const SECRET_QUERY_NAME = /^(?:code|otp)$|secret|token/i;

/** A language prefix as @nuxtjs/i18n puts it in front of a route (`/de`, `/en-GB`). */
const LOCALE_PREFIX = /^\/[a-z]{2}(?:-[a-z]{2})?(?=\/)/;

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** `{ user }` of an auth-state cookie; `undefined` when the value is no such state. */
function authStateUser(value: string): unknown {
  try {
    const state = JSON.parse(decode(value)) as null | { user?: unknown };
    return state && typeof state === 'object' && 'user' in state ? state.user : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Whether a `Cookie` header holds anything that identifies the visitor.
 *
 * The auth state is recognised by its content, whatever it is called (`cookieNames.state`,
 * `cookiePrefix`). `useLtAuth()` also writes it for anonymous visitors, with `user: null`: judged
 * by name, every second page view of the public site would go out uncompressed.
 */
export function hasSecretCookie(cookie: string | undefined): boolean {
  return (cookie ?? '').split(';').some((entry) => {
    const separator = entry.indexOf('=');
    const name = (separator < 0 ? entry : entry.slice(0, separator)).trim();
    const value = separator < 0 ? '' : entry.slice(separator + 1).trim();
    if (!name || !value) return false;
    const user = authStateUser(value);
    return user === undefined ? SECRET_COOKIE_NAME.test(name) : Boolean(user);
  });
}

/** The path as the router sees it: without `app.baseURL`, decoded, in lower case. */
function routePath(url: string, baseURL: string): string {
  const path = decode(url.split(/[?#]/)[0] ?? '').toLowerCase();
  const base = baseURL.toLowerCase().replace(/\/+$/, '');
  return base && (path === base || path.startsWith(`${base}/`)) ? path.slice(base.length) || '/' : path;
}

export interface CompressibleRequest {
  authorization?: string;
  /** `app.baseURL` */
  baseURL?: string;
  cookie?: string;
  /** Areas on top of {@link HTML_COMPRESSION_EXCLUDED_PATHS} */
  excludePaths?: string[];
  /** The requested address as the client sent it, query included */
  url: string;
}

/** Whether the page at this address may be compressed for this visitor. */
export function isCompressiblePage(request: CompressibleRequest): boolean {
  if (request.authorization || hasSecretCookie(request.cookie)) return false;

  const query = request.url.split('#')[0]!.split('?').slice(1).join('?');
  if ([...new URLSearchParams(query).keys()].some((name) => SECRET_QUERY_NAME.test(name))) return false;

  const path = routePath(request.url, request.baseURL ?? '/');
  const candidates = [path, path.replace(LOCALE_PREFIX, '')];
  return ![...HTML_COMPRESSION_EXCLUDED_PATHS, ...(request.excludePaths ?? [])].some((entry) => {
    const area = `/${entry}`.toLowerCase().replace(/^\/+/, '/').replace(/\/+$/, '');
    return candidates.some((candidate) => candidate === area || candidate.startsWith(`${area}/`));
  });
}

/** Choose the encoding from an `Accept-Encoding` header. Parsed, not searched: `br;q=0` refuses Brotli. */
export function pickHtmlEncoding(accept: string | undefined): HtmlEncoding | null {
  const weights = new Map<string, number>();
  for (const part of (accept ?? '').toLowerCase().split(',')) {
    const [token = '', ...params] = part.split(';').map((value) => value.trim());
    if (!token) continue;
    const quality = params.find((param) => param.startsWith('q='));
    weights.set(token, quality ? Number(quality.slice(2)) : 1);
  }
  const accepts = (name: string): boolean => (weights.get(name) ?? weights.get('*') ?? 0) > 0;
  if (accepts('br')) return 'br';
  return accepts('gzip') ? 'gzip' : null;
}

/** Add `Accept-Encoding` to a `Vary` header, so a cache keeps the encodings apart. */
export function varyByEncoding(vary: string | undefined): string {
  if (!vary) return 'Accept-Encoding';
  const listed = vary.split(',').map((field) => field.trim().toLowerCase());
  return listed.includes('accept-encoding') || listed.includes('*') ? vary : `${vary}, Accept-Encoding`;
}

/**
 * Compress a page, or `null` when it is too small.
 *
 * Brotli quality 5 instead of the default 11: this runs on every request, where 11 costs far more
 * time than the few bytes it saves.
 */
export async function compressHtml(html: string, encoding: HtmlEncoding): Promise<null | Uint8Array> {
  const raw = Buffer.from(html, 'utf8');
  if (raw.byteLength < MIN_BYTES) return null;
  return encoding === 'br' ? brotliAsync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: raw.byteLength } }) : gzipAsync(raw);
}
