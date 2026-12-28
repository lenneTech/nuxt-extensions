# @lenne.tech/nuxt-extensions

Reusable Nuxt 4 module providing composables, components, utilities, and Better Auth integration for lenne.tech projects.

## Architecture

```
src/
├── module.ts              # Nuxt module entry point (auto-imports, plugin registration)
├── runtime/
│   ├── composables/       # Auto-imported composables
│   ├── components/        # Auto-imported components
│   ├── lib/               # Library exports (auth-client, auth-state, ai)
│   ├── middleware/        # Route middleware (system setup)
│   ├── plugins/           # Nuxt plugins (auth interceptor, error translation, config check)
│   ├── server/            # Nitro code: the opt-in security.txt route and the HTML compression (auth talks to the backend directly, no proxy)
│   ├── testing/           # Playwright test helpers
│   ├── types/             # TypeScript type definitions
│   └── utils/             # Auto-imported utility functions
```

## Key Composables

### Auth + uploads + utilities

| Composable | Purpose |
|-----------|---------|
| `useLtAuth()` | Authentication state, login (password, passkey, social provider), second factor (authenticator app, code by e-mail), logout, session management, password change + reset |
| `useLtAuthClient()` | Raw Better Auth client access (`twoFactor.*`, `admin.*`, `passkey`, `signIn.social`) |
| `useSystemSetup()` | First-admin setup flow: status, HTTP-setup release + setup token (nest-server >= 12.4.0) |
| `useLtTusUpload()` | TUS resumable file uploads |
| `useLtFile()` | File utilities (size formatting; file links on the API, the public URL also during SSR; `getImageUrl()` / `getImageSrcset()` for nest-server's `file.imageVariants`) |
| `useLtShare()` | Web Share API with clipboard fallback |
| `useLtList()` | Search, sort, paging, selection and states of a list; `<LtDataTable>` renders it |
| `useLtConfirm()` | Ask before an action, answers `true` or `false` |
| `useLtUnsavedChanges()` | Ask before a page with unsaved input is left |
| `useLtConfirmLeave()` | Ask for every open form before signing out |
| `useLtErrorTranslation()` | Translate backend error codes |

### AI assistant (nest-server AI module)

| Composable | Purpose |
|-----------|---------|
| `useLtAi()` | One-shot `prompt()` + streaming `promptStream()` (POST `/ai/prompt` / `/ai/stream`) |
| `useLtAiChat()` | Multi-turn chat: streaming, budget summary, confirmation gate, `stop()`/`clear()`, optional `maxMessages` cap, auto-stop on unmount |
| `useLtAiConnections()` | User-facing list of available connections + `select()` |
| `useLtAiSettings()` | The user's own AI settings: MCP confirmation switch (`GET/PUT /ai/settings`, `enforced` → show disabled) |
| `useLtAiStatus()` | Whether the API's AI module is on (`GET /ai/status`, public; 404 = off): `enabled`, `mcp`, shared `useState`, one request per app start, fails closed |
| `useLtAiUsage()` | Full token/prompt usage breakdown (`GET /ai/usage`) |
| `useLtAiPrompts()` | User-facing CRUD for re-usable prompt snippets ("Vorlagen", `scope: 'user'` / `'tenant'`). `load()` = active only (chat picker); `load({ includeDisabled: true })` = management list (nest-server >= 12.7.0), kept for the reload after create/update/remove |
| `useLtAiPlaceholders()` | Loads the backend's `{{placeholder}}` registry for editor sidebars |
| `useLtAiAdmin()` | Admin CRUD: connections, preferences, budget limits, slots, prompt hints, interactions — server-gated |

### Offline sync (nest-server sync module, opt-in)

| Composable | Purpose |
|-----------|---------|
| `useLtOfflineSync(model, options?)` | Offline read/write of one model in IndexedDB; push/pull against `/sync`, hints, conflicts, tabs, owner check |

### Tenant context (nest-server multi-tenancy, opt-in)

| Composable | Purpose |
|-----------|---------|
| `useLtTenant()` | The user's tenants (`mineEndpoint`), the selection (cookie, SSR-readable), `currentRole`, `hasTenantRole()`, `load()` / `select()` / `clear()`; the header on every API request in the browser |

## Module Configuration

Configure in `nuxt.config.ts` (top-level key is `ltExtensions`):

```typescript
export default defineNuxtConfig({
  modules: ['@lenne.tech/nuxt-extensions'],
  ltExtensions: {
    auth: {
      enabled: true,                 // only gates the 401 interceptor (= interceptor.enabled); the auth composables stay
      basePath: '/iam',              // Better-Auth endpoint prefix
      loginPath: '/auth/login',
      enableAdmin: false,            // nest-server serves no admin routes (DEV-4076)
      enablePasskey: true,
      enableTwoFactor: true,
    },
    errorTranslation: {
      enabled: true,
      defaultLocale: 'de',
    },
    tus: {
      defaultEndpoint: '/tus',       // nest-server's TUS path (default)
      defaultChunkSize: 5 * 1024 * 1024,  // 5MB
    },
    i18n: {
      autoMerge: true,
    },
    ai: {
      enabled: true,
      basePath: '/ai',               // Must match the nest-server AI controller
    },
    sync: {
      enabled: false,                // opt-in: useLtOfflineSync() + sign-out cleanup
      basePath: '/sync',             // Must match the nest-server sync module
    },
    tenant: false,                   // opt-in: true or { headerName, cookieName, mineEndpoint, roleHierarchy }
    htmlCompression: {
      enabled: true,                 // Brotli/gzip for public pages on a Node server
      excludePaths: [],              // more areas never compressed, on top of /app, /admin, /auth
    },
    imageVariants: {
      widths: [160, 320, 640, 960, 1280, 1920],  // must match file.imageVariants.widths on the API
    },
    formLabelAssociation: {
      enabled: true,                 // repair <label for> broken by an SSR/client useId() divergence
      maxRepairMs: 1500,             // how long to keep repairing deferred subtrees
    },
    preHydrationInput: {
      enabled: true,                 // keep text typed before hydration instead of losing it
      maxRestoreMs: 1500,            // how long to keep repairing deferred subtrees
    },
    securityTxt: {
      enabled: false,                // opt-in: /.well-known/security.txt (RFC 9116)
      contact: 'mailto:security@lenne.tech',
    },
  },
});
```

The API base URL is resolved at runtime from `NUXT_PUBLIC_API_URL` (client + SSR fallback) and the optional `NUXT_API_URL` (SSR-only, e.g. for internal cluster addresses). `NUXT_API_URL` is never promoted into the public bundle.

**URLs that end up in HTML use `buildLtPublicApiUrl()`, never `buildLtApiUrl()`.** During SSR
`buildLtApiUrl()` and `getLtApiBase()` return `NUXT_API_URL`: they build the URLs the server
requests itself. Rendered into `src`, `href`, `srcset`, a CSS `url()` or a `useState` value, that
internal address (`http://api:3000`) reaches every visitor, and images and downloads break in
production only, where it differs from the public one. A project with a vendored core did exactly
that in November 2026. `buildLtPublicApiUrl()` (auto-imported, also in `/lib`) and the file links
of `useLtFile()` use the browser's address during SSR too.

- **Nothing this module renders or stores in state may use the request URL.** Error texts count:
  Node's fetch names the request URL in some errors, so `useLtAiStatus()` stores fixed texts, never
  `error.message`.
- **Guards:** `test/ssr-api-url-in-html.test.ts` renders in the server scope with an internal and a
  public address (part of `check`), and `check:consumer` renders a page on the built Nitro server
  with `NUXT_API_URL` set (part of `release`). Both fail as soon as the internal host is in the HTML.

**SSR requests reach the API with the app server's address, never the visitor's.** The server
sends them itself: over `NUXT_API_URL` they skip the reverse proxy and carry no `X-Forwarded-For`,
over the public URL the proxy writes the app server's address. Better Auth's key is then
`<app server address>|<path>`, or `no-trusted-ip|<path>` over `NUXT_API_URL` when nest-server does
not pass `request.ip` on (before 12.15.4, or without `trustProxy`; the incident's key). Either way Better Auth counts them in one rate-limit bucket per path for all visitors
together (by default in production 429 once it has counted 100 requests without a 10-second pause
between two, so steady traffic fills it at any rate), and nest-server's IP-keyed limiters see the
app's address for each. Found in Dec 2026 in a project whose global middleware asked
`/iam/get-session` during SSR whenever `lt-auth-state` claimed a user: a forged cookie was enough
to fill the bucket, and the 429 skipped the middleware's session gates. README, "SSR requests reach
the API with the app server's address…", tells projects what to do.

- **The module sends no Better-Auth request on the server, and it must stay that way.**
  `validateSession()` reads only the cookie there; get-session, `/token` and the 401 probe are
  client-only. Since 4.0.12 that includes the JWT retry of `fetchWithAuth()`: up to 4.0.11 a 401
  during SSR, with `lt-auth-state` claiming a user (forgeable), asked `/token` from the app server,
  a request without a cookie that never succeeded. Two guards hold it, as ng-base does
  (`recoverFrom401()`, `mintJwt()`): `createLtAuthFetchFor` passes a server-side 401 through, and
  `requestLtJwt()` answers `null` on the server; `test/ssr-no-token-request.test.ts` turns red
  without them. The one SSR request to the auth base is `fetchFeatures()` (`/features`), which
  nest-server serves from its own controller, outside Better Auth's limiter (as it does `/session`);
  its own `betterAuth.rateLimit` skips both by default from 12.15.4 / 11.46.14 on.
- **No helper forwards a client IP from SSR, on purpose** (Kai, Dec 2026). The API must trust that
  hop, and the header must hold exactly one address, taken from the right of the incoming
  `X-Forwarded-For` with a hop count that differs per deployment, replacing whatever the visitor
  sent. One wrong count lets a visitor choose the IP the sign-in protection counts. Never wrap the
  server's `fetch` for it either: module scope on the server is shared by every request.

## Authentication (Better Auth)

- SSR-safe session management via `useLtAuth()`
- Auth requests go **directly** to the backend Better-Auth endpoints (`basePath: '/iam'`) via `ltAuthFetch` (the session cookie; JWT only when the API reports `jwt: true`) — the module ships **no** local Nitro `/api/auth/**` proxy
- Protected-route gating is the consumer's own middleware (see "Custom Auth Middleware Pattern" below); the module only registers the optional `lt-system-setup` middleware
- Passkey (WebAuthn) support via `@better-auth/passkey` peer dependency
- 2FA (TOTP) support built-in
- Sign-in through a social provider the API configured (`signIn.social`, see below)

### Auth Flow

1. Frontend calls `useLtAuth().signIn()` / `.signUp()`
2. The Better-Auth client sends the request straight to the backend Better-Auth endpoints (`basePath: '/iam'`), with the base URL resolved by `buildLtApiUrl` (`NUXT_PUBLIC_API_URL` / SSR `NUXT_API_URL`)
3. The backend sets the session as an `httpOnly` cookie (`iam.session_token`); `lt-auth-state` is the non-httpOnly client-side cache used by middleware
4. Subsequent authenticated requests use `ltAuthFetch` (cookie mode; JWT mode only with an API that reports `jwt: true`, since 4.1.0)

### One authenticated fetch (DEV-4074)

`useLtAuth().fetchWithAuth` and `ltAuthFetch` / `createLtAuthFetch` are ONE implementation:
`createLtAuthFetchFor` in `lib/auth-state.ts`. They used to be two copies, and only one of them
renewed an expired JWT. Do not write a third one; a caller with its own state passes it in.

- **A 401 while signed in fetches a JWT once and retries once, in the browser only** (on the server
  the 401 goes back to the caller, see "SSR requests reach the API…" above), and only from an API
  that reports `jwt: true` (see below). Cookie mode: the switch to JWT.
  JWT mode: the bearer had expired (15 minutes against a 7-day session). One `GET <basePath>/token`
  per burst, shared by every caller (`requestLtJwtAfter401`); each caller stores the token where it
  keeps its own (`adoptJwt`: the cookies, or the composable's `useCookie` refs).
- **A 401 the bearer did not cause is never retried in JWT mode.** `ltAuthFetch`: Better-Auth's own
  routes (under the auth base), where a 401 is the verdict of sign-in, 2FA or passkey; sending a wrong
  password or code again counts twice against the rate limit. `fetchWithAuth`: the cookie-bound paths.
- **Cookies in JWT mode differ on purpose.** `ltAuthFetch` always sends them: nest-server
  (>= 11.13.1) falls back to the session cookie when the bearer fails, and Better-Auth's own routes
  read the session from it. `fetchWithAuth` sends them only to passkey, 2FA and `/get-session`
  (`cookiesInJwtMode: 'auth-paths'`, as ng-base does). Changing either is a behaviour change.
- **The JWT comes from `auth.basePath`.** Without an argument, `ltAuthFetch`, `createLtAuthFetch()`
  and `attemptLtJwtSwitch()` read it from the runtime config. `requestLtJwt()` is the only place a
  JWT is fetched, `useLtAuth().switchToJwtMode()` included.
- **Only an API that reports `jwt: true` in `/features` is asked for a JWT** (since 4.1.0; Kai, Dec
  2026: the stack signs in through the httpOnly session cookie, JWT is the API's opt-in, nest-server
  `betterAuth.jwt`). A missing flag, a failed features request or none at all mean no JWT. Up to
  4.0.12 everything but `jwt: false` asked, and a stage whose `/token` answered 500 for two months
  behaved unlike production unnoticed: `switchToJwtMode().catch(() => {})` kept it on the cookie.
  `fetchFeatures()` hands its request to `noteLtJwtServedBy()`; `requestLtJwt()` awaits it (at app
  start `validateSession()` asks for the JWT while it is in flight), and with nothing noted in the
  tab it asks `/features` itself, once (`ltApiServesJwt()`, as ng-base's `apiServesJwt()`). A
  failed request is not remembered (it keeps only an earlier answer), so the next JWT request asks
  again: remembered, one 502 during a deploy ended JWT renewal for the tab, and a stored JWT then
  expired into 401s until a reload.
  Features an SSR render fetched (the starter's register page) reach the client in the payload:
  `noteLtJwtServedByPayload()` counts them only while nothing in the tab was noted, so a second
  `useLtAuth()` call never replaces a request in flight. Client only. An answer is an object: a
  200 with something else (a proxy's HTML page) counts as a failed request (4.1.1, as ng-base).
  **Only an answer counts**
  (`lt-auth-features-answered`): a failed app-start request sets `lt-auth-features-fetched` back to
  `false`, so the next `useLtAuth()` call asks again. In 4.1.0 it stayed `true`, the next call noted
  the empty features of the failed request as an answer, and an API reporting `jwt: true` was asked
  for no JWT in that tab until a reload. A JWT the sign-in answer
  already carries (`cookies: false`, 2FA, social) is stored as before: the API handed it over.
- **`jwt: false` ends a stored JWT mode** (`leaveJwtModeWhenUnserved()` in `useLtAuth()`, on a
  live answer and on the payload): `lt-jwt-token` is deleted, the user stays signed in on the
  session cookie, so existing users move over on their next visit. Only an explicit `false`; an
  unknown flag deletes nothing. `validateSession()` never puts JWT mode back once the tab knows
  `false` (`isLtJwtUnserved()`): another instance's `useCookie` ref may still hold the token.
  A live answer that arrives after a sign-out ends nothing (sign-out epoch): this instance's refs
  may still hold the user who signed out, and `setUser()` would write them back (4.1.0).
- **JWT mode on an API that answered without `jwt: true` goes on on the session cookie** (since
  4.1.1, `goOnOnSessionCookie()` in the 401 interceptor): the probe finds the session alive, no
  fresh JWT comes (`requestLtJwt()` asks none from such an API), and a `get-session` without a
  bearer still finds it. Then `lt-jwt-token` is deleted and the user goes on in cookie mode. In
  4.1.0 the expired JWT kept going out, every request failed with 401 and the probe kept answering
  "alive". **Only after a features answer without `jwt: true`** (`isLtJwtWithheldByAnswer()`), never
  with JWTs on or without an answer: nest-server then also takes a valid `lt-jwt-token` cookie as the
  credential when no bearer comes (`core-better-auth.middleware.ts`, "Strategy 2"), so the check
  could pass on the JWT itself, and with `cookies: false`, after a `/token` that failed for a moment
  (429 from the shared limiter, a 5xx), deleting it signed a live user out (found by ng-base's
  release review). A broken `/token` under `jwt: true` therefore keeps JWT mode, as up to 4.1.0.
  Nothing is written when a sign-out, leaving JWT mode or a JWT a parallel request renewed came while
  the cookie was asked; the probe's verdict never changes. ng-base does the same (22.3.1).
  `test/auth-interceptor.test.ts` holds this.
- **A broken `/token` on an API that reports `jwt: true` warns once** (`warnLtJwtUnavailable`):
  every status but 401/403, a 2xx without a JWT, no connection. 401/403 is a gone session.
  No module option for any of this, on purpose: the API is the one source, and a second switch in
  the app could disagree with it. ng-base behaves the same. `test/jwt-disabled-api.test.ts` holds
  this; suites that test the JWT paths model a JWT API with `serveLtJwt()` (`test/stubs/jwt-api.ts`).

## AI Assistant Flow

- All AI composables route through `ltAuthFetch` (Cookie/JWT dual mode) and `buildLtAiUrl` (SSR/public URL resolution), so they inherit the same auth + URL behaviour as the rest of the library.
- `useLtAi.promptStream()` and `useLtAiChat()` consume `POST /ai/stream` via `fetch` + `ReadableStream` (NOT `EventSource` — the endpoint is `POST` with auth). The SSE parser is robust against split chunks, keep-alive comments, malformed lines, and oversized lines (>1 MiB throws).
- `useLtAiAdmin()` is exposed as a regular composable; admin gating is enforced server-side (`@Restricted(ADMIN)`). Render admin UI behind a frontend route guard for UX, but trust the backend for authorization.
- The chat composable's `messages` ref is a shallow `Readonly<Ref<LtAiMessage[]>>` so child components can bind individual messages while preserving streaming reactivity.

## Offline Sync

`useLtOfflineSync()` is the client of the nest-server sync module (>= 12.2.0); the protocol is
`docs/offline-sync-protocol.md` in nest-server. Both ends are opt-in: `ltExtensions.sync.enabled`
here, a sync model (`@PersistedModel({ sync })` + `@SyncService`) on the API.

**The local data belongs to the signed-in user, and only explicit sign-out deletes it:**

- `useLtAuth().signOut()` sends what is unsent (at most 5 s), signs out, then deletes the whole
  IndexedDB database `lt-offline-sync`. **A custom sign-out that bypasses it must call
  `flushLtSyncBeforeSignOut(userId)` and `deleteLtSyncDatabase()` (from `/lib`) itself** — otherwise
  the user's records stay on the device.
- **The flush sends only the signing-out user's own changes.** After an expired session the outbox
  of the PREVIOUS user is still there; pushed under the current session it would land in the
  current user's account. `flushLtSyncBeforeSignOut` compares the stored owner with `userId`.
- **An expired session deletes nothing.** The 401 interceptor calls `clearUser()`, not `signOut()`,
  on purpose: the protocol promises that after signing in again the same changes go out without
  duplicates. Never hook the sync cleanup into `clearUser()` — that would delete unsent work on
  every expired session.
- Another user wipes the data before anything is shown or pulled (`claimLtSyncOwner`, one
  transaction); so does data WITHOUT an owner. Nobody signed in sees nothing.
- **Every write of a sync run is fenced by the owner it started for** (`runLtSyncTx(…, { owner })`).
  An answer arriving after sign-out deleted the database, or after another account claimed it,
  would otherwise reopen the database and write the previous user's records for the next one.
- Local data is kept per model AND tenant (`ltSyncScope`): the server stamps a create into the
  tenant of its `X-Tenant-Id`, so one tenant's unsent change must never go out under another.

**Rules that keep the engine correct (`src/runtime/lib/sync.ts`):**

- A push carries at most ONE change per record, and the next one goes out only once the one before
  it is `applied` or `merged`. Its `baseVersion` assumes exactly that; sent while the first is open
  (`retry`) or after it was refused (`rejected`, `not_found`, `conflict`), it can meet another
  writer's version with the same number and be applied on top of it. So it waits behind a `retry`
  and is dropped after a refusal (protocol §11 since nest-server 12.3.0, which also guards this
  server-side within one request).
- An outbox item a push has carried (`attempted`) is never edited again; a later edit becomes a new
  item. Read-and-mark happens in one IndexedDB transaction.
- `onConflict` runs outside any IndexedDB transaction (an awaited hook would let the transaction
  auto-commit). Nothing inside `runLtSyncTx()` may await anything but that transaction's requests.
- Hints are read with `fetch`, not `EventSource` (no `Authorization` header in JWT mode). Every
  reconnect pulls once: the server ends the stream on purpose and never replays the hint it missed.
- ONE hint stream per tab and tenant (`subscribeLtSyncHints`), for every model in use. A stream per
  composable call holds a connection each; over HTTP/1.1 six of them stall every API request.
- A refused change (`rejected`) to a record the server has drops the cursor, so the pull right after
  restores the server's state; otherwise the device would keep showing the refused value.

**Tests:** `test/sync-engine.test.ts` runs the protocol's five client scenarios (offline
create/change/delete, conflict, two tabs, expired session, cleared storage) against
`test/fixtures/sync-server.ts` with `fake-indexeddb`. The browser E2E against a real nest-server
lives in the nuxt-base-starter (DEV-3919).

A service worker must never cache `/sync` or `/iam` responses (nest-server
`src/core/modules/sync/SECURITY.md`).

## Tenant Context

`ltExtensions.tenant` is the frontend half of nest-server's `multiTenancy`: the selected tenant goes
out as `x-tenant-id` (`headerName`) with every `fetch` in the browser (client plugin
`tenant-header.client.ts`) and with TUS uploads. The decisions live in `lib/auth-state.ts` (section "Tenant Header"),
`useLtTenant()` builds on them. Tests: `test/tenant-header.test.ts`, `test/use-lt-tenant.test.ts`,
`test/tenant-module-options.test.ts`.

- **Never send the header to Better-Auth's routes (`auth.basePath`).** With nest-server's default
  `betterAuth.skipTenantCheck: true` a header there is validated, not ignored: a tenant the user is
  no longer a member of fails `get-session` and `/token` with `LTNS_0103`, the session check itself.
- **Never to offline sync (`sync.basePath`).** The engine sends the tenant of the data's scope
  (`ltSyncScope`); an automatic header would push a change made under one tenant into another.
  A tenant app passes `tenantId: currentTenantId.value` to `useLtOfflineSync()`.
- **Wrap `globalThis.fetch`, never `globalThis.$fetch`.** In Nuxt 4 an app's `$fetch` and the one
  `useFetch` uses are a constant imported from `#build/fetch`, taken before any plugin runs
  (checked in 4.5.1, 4.6.4, 4.7.0); a `$fetch` wrapper reached none of them. That was the whole
  cause of the first offers test failing (Dec 2026, 403 `LTNS_0105`: no header on `GET /offers`).
  ofetch calls `globalThis.fetch` on every request, and so do `ltAuthFetch` and the generated SDK.
- **`useRuntimeConfig()` at request time: browser fine, server not.** In the browser Nuxt keeps the
  app as a singleton once the plugins ran (`callWithNuxt` → `nuxtAppCtx.set()`), so it answers
  after an `await` too. The plugin still hands `nuxtApp.$config` to
  `rememberLtClientRuntimeConfig()` as a safety net for a page without that app (several Nuxt
  apps); `useLtRuntimeConfig()` falls back to it, in the browser only. During SSR it does throw
  after an `await` (no `asyncContext`), which is why `useLtTenant()` builds its URLs at creation.
- **Never during SSR, never from module scope on the server.** The globals and the module scope are
  shared by every request Nitro serves at once; a server-side wrapper would hand one visitor's
  tenant to another. `getLtTenantId()` answers `null` on the server; SSR code passes
  `useLtTenant().headers`. `load()` on the server forwards the visitor's cookies (read when the
  composable is created) to `mineEndpoint`.
- **The selection is bound to the user who made it** (`{ id, name, userId }` in the cookie). An
  expired session calls `clearUser()`, which deletes no cookie; without the binding the next user on
  the device would send the previous user's tenant. Do not reduce the cookie to the bare id.
- **`signOut()` keeps the selection, without the name** (`keepLtTenantIdOnly()`, since 4.0.9). The
  same user signing in again must work in the tenant they had (DEV-4444): deleting it put them
  silently into the first tenant of their list, with no `replacedTenant` notice, and a new record
  went into the wrong tenant. The binding above keeps it from anybody else; dropping the name
  leaves only opaque ids on a shared device, and `load()` writes the name back. The list is still
  forgotten (it belongs to the session); `useLtTenant().clear()` forgets everything.
- **`load()` while hydrating reuses the payload list but still reconciles the selection.** The
  server never writes a deletion, so a selection the list no longer contains (last membership
  lost) is still in the browser and must be deleted there. The `mineEndpoint` URL is built when the
  composable is created: `load()` after an `await` during SSR has no context to build it.
- **A header the caller set wins, in any spelling** (`Headers.has`, and a case-insensitive check
  for TUS, whose headers go out key by key).
- **`roleHierarchy` is resolved outside `defaultOptions`** (`resolveLtTenantOptions`), like the list
  defaults of security.txt: `defu` would merge the default hierarchy into a project's own.
- nest-server has no tenant model: `mineEndpoint` (default `/tenants/mine`) is the project's,
  answering `[{ id, name, role }]` without a tenant header.

## Testing Helpers

Playwright helpers, imported from `@lenne.tech/nuxt-extensions/testing` (the starter's E2E tests use
them this way):

```typescript
import { fillInput, generateTestUser, gotoAndWaitForHydration, waitForURLAndHydration } from '@lenne.tech/nuxt-extensions/testing';

const user = generateTestUser('e2e');
await gotoAndWaitForHydration(page, '/auth/register');
await fillInput(page, 'input[name="email"]', user.email);
```

| Group | Exports |
|-------|---------|
| Hydration | `waitForHydration`, `gotoAndWaitForHydration`, `waitForURLAndHydration`, `DEFAULT_HYDRATION_TIMEOUT` |
| Input | `fillInput`, `fillInputs` |
| Test data | `generateTestUser` (type `TestUser`), `generateRandomString` |
| TOTP / 2FA | `generateTOTP`, `extractTOTPSecret`, `parseTOTPUrl` |
| Waiting, reading | `waitForElement`, `waitForNetworkIdle`, `hasText`, `getAllText` |

There is no `createTestUser` or `loginTestUser`. A test registers and signs in through the pages, as
the starter's specs do. `test/doc-imports.test.ts` fails when this file or the README imports a
name that `/testing` or `/lib` does not export.

## Authentication Cookie Rules

The `useLtAuth()` composable manages the `lt-auth-state` cookie for authentication state. Projects that implement custom auth middleware MUST follow these rules:

### DO:
- Use `useLtAuth()` for all auth state management (login, logout, session validation)
- In custom auth middleware, read `lt-auth-state` via `document.cookie` (client) or `useCookie('lt-auth-state')` (server) — but ONLY for reading, never writing
- Let `setUser()` and `clearUser()` handle all cookie mutations

### DON'T:
- Don't manually set `lt-auth-state` via `document.cookie` outside of `useLtAuth()`
- Don't call `useCookie('lt-auth-state')` with different options than `useLtAuth()` uses (`maxAge: 604800, sameSite: 'lax'`)
- Don't URL-decode or JSON-parse the cookie value manually on the server — `useCookie` handles this automatically
- Don't write to `authState.value` from custom middleware — this generates a `Set-Cookie` header in the SSR response that may overwrite the browser's cookie
- Don't store the `token` of a 2FA or passkey answer yourself. Finish a 2FA sign-in with `useLtAuth().twoFactor.verifyTotp()` / `verifyBackupCode()`; a JWT in the answer is stored by the client (below), a session token never.

### The session token never reaches `lt-jwt-token`:
Better-Auth answers `two-factor/verify-totp` and `verify-backup-code` with `{ token, user }`, and
`passkey/verify-authentication` with `{ session, user }`; nest-server forwards these routes
unchanged. That token is the session token, the value the API keeps in the httpOnly
`iam.session_token` cookie. The starter's 2FA page stored it as the "JWT" in the readable
`lt-jwt-token` cookie, so one XSS was enough to take the session for its whole lifetime
(nuxt-extensions 1.26.0 closes it).

- **`lt-jwt-token` holds a JWT or nothing.** The `jwtToken` ref, `setLtJwtToken()`,
  `switchToJwtMode()`, `attemptLtJwtSwitch()` and `signIn` / `signUp` take a value only when
  `isLtJwtShaped()` says so. That is the same test as nest-server's `isJwtShaped`: three segments,
  header `eyJ`. Test fixtures need JWT-shaped tokens too; `'a.b.c'` is refused.
- **A JWT comes from `GET /iam/token`, or from a body the server already converted** (sign-in with
  `cookies: false`; nest-server's `resolveJwtToken` never returns the session token there). The
  forwarded routes count too: where the body may carry a token (`cookies: false` or
  `exposeTokenInBody`), nest-server's `presentSessionTokens` (12.6.1, rotation 12.7.1) answers
  `verify-totp`, `verify-backup-code` and `change-password` with the JWT of the session that is
  valid after the answer, from 12.11.1 on also `two-factor/disable` and `two-factor/enable` when
  they replaced the session (12.11.0 sends no token there).
- **Anything else found in `lt-jwt-token` is deleted** on start (`useLtAuth()`) and on read
  (`getLtJwtToken()`), along with its JWT mode, because leaked values from before 1.26.0 are
  still in users' browsers. Never write such a value there "temporarily".
- **`setUser(user, 'jwt')` without a stored JWT falls back to `'cookie'`** and fetches the JWT.
  Without that fallback, the refusal above would turn a hand-written 2FA page into a sign-in that
  sends no credentials at all.
- **`setUser(user)` without a mode keeps the mode for the signed-in user (same `id`), and starts
  any other user on `'cookie'`** (since 4.0.5). The starter's security.vue calls
  `setUser({ ...user.value, twoFactorEnabled: true })` after turning 2FA on; with the old default
  `'cookie'` that left JWT mode, and the JWT the client had just stored was no longer sent: the
  app then depended on a session cookie, which JWT mode exists not to rely on. Never let another
  user keep JWT mode: the stored JWT is the previous user's.
- **`validateSession()` keeps the mode for the signed-in user while a JWT is stored** (since
  4.0.6; ng-base does the same since 22.0.0). Up to 4.0.5 it set `'cookie'` and fetched a new JWT,
  so after every page load in JWT mode requests went out without the bearer until `/iam/token`
  answered; the starter's E2E measured `two-factor/disable` without an `Authorization` header.
  With `cookies: false` those requests, and the cookie-only `/iam/token` itself, then worked only
  because nest-server reads the JWT cookie when no bearer comes, and before 12.11.2 it ignored
  `COOKIE_PREFIX` there. Another user, or JWT mode without a stored JWT, starts on `'cookie'`.
  **The `/iam/token` request on every page load stays, in JWT mode too, wherever the API reports
  `jwt: true`.** With `cookies: false`
  nest-server sets no session cookie, so `/iam/token` can only be paid for by a JWT cookie that is
  still valid, and an expired JWT cannot be renewed at all; ng-base renews before sending
  (`currentJwt()`), this module has nothing like it. Asking `/iam/token` only in cookie mode was
  tried during 4.0.6 and ended every such sign-in with its first JWT, however often the page was
  loaded. `test/validate-session-mode.test.ts` holds this.
- **`validateSession()` signs out a cached user the API has no session for** (since 4.0.6): a
  `get-session` that ANSWERED without a session (not pending, no `error`), outside JWT mode with a
  stored JWT, and confirmed by a direct `get-session` (`probeSession()`, the 401 interceptor's
  rules: 401/403 or an empty 200 is dead, 5xx/429/network decides nothing) → `clearUser()`,
  `false`. Up to 4.0.5 the cached user was trusted there: a project's API session had expired, the
  page greeted the user by name, and every protected call failed (its API answered 403, so the
  interceptor never fired either). **Never drop the confirming probe**: Better Auth's session atom
  can hold a stale empty answer after a sign-in that does not refetch it, and a page load must not
  undo a sign-in. `clearUser()`, not `signOut()`: an expired session deletes no offline-sync data.
  **The sign-out keeps the redirect** (since 4.0.7): it sets `setLtSignedOutAtValidation(true)`
  (`lib/auth-state.ts`, internal), and the interceptor handles a 401 without a signed-in user when
  that note is set, so the next 401 confirms the dead session and goes to the login page as it did
  for the cached user. In 4.0.6 the guard `if (!isAuthenticated) return` swallowed it, and the
  visitor stayed on the protected page, shown as signed out, with every request failing (ng-base
  found the same gap in 22.1.4). `setUser()` and `clearUser()` reset the note.
- **Nothing started before a sign-out writes after it** (since 4.0.9). `clearLtAuthCookies()`
  counts the sign-outs (`getLtSignOutEpoch()`, internal); `validateSession()` compares the count
  after every `await` and returns `false` without writing, `requestLtJwt()` returns `null` for a
  JWT that arrived after one, so no caller (`switchToJwtMode()`, the 401 retry) stores it. Up to
  4.0.8 a get-session answer that arrived after `signOut()` went through `setUser()`: name and
  e-mail back in `lt-auth-state`, the user shown signed in, the login page redirected by a guest
  guard (ng-base-starter reproduced it against ng-base 22.1.5). A new async path that writes the
  auth state or a JWT checks the count the same way. `test/sign-out-race.test.ts` holds this.
- **`signUp.email()` takes `emailVerificationRequired: true` as no sign-in** (since 4.0.10). With
  email verification on, nest-server revokes the session it just created and answers with the user
  but no session. Up to 4.0.9 that user went into `lt-auth-state` and `switchToJwtMode()` asked
  `/iam/token` for a dead session: a 401 on every sign-up (measured in nuxt-base-starter 4.0.9).
  The composable now returns the answer untouched and writes nothing; the page reads the flag.
  `test/sign-up-email-verification.test.ts` holds this.
- **`useLtAuthClient().twoFactor.verify*` / `enable` / `disable`, `changePassword` and
  `signIn.social` strip a non-JWT `token` from the answer**, and `authenticateWithPasskey()`
  returns no `session`. Keep all of them: application code that never receives the session token
  cannot store it.
- **`useLtAuthClient().twoFactor.verify*` / `enable` / `disable` and `changePassword` store a JWT
  the answer carries** (`storingAnswerJwt`, since 4.0.5), strip any other token
  (`withoutSessionToken`) and leave the auth mode alone. Since nest-server 12.11.0 every JWT is
  bound to its session (`sid`), and turning 2FA on or off or changing the password with
  `revokeOtherSessions` replaces the session. From then on the JWT stored before is refused. The starter turns 2FA on through this client, not
  through `useLtAuth()`, so without the store its next request in JWT mode would carry the refused
  JWT. `useLtAuth().twoFactor.verify*` takes the same JWT in `completeForwardedSignIn()`, with no
  `/iam/token` request. Only `result.data` is read: with `throw: true` nothing is stored.
  The store writes `document.cookie`; the composable's `useCookie` refs follow through Nuxt's
  cookieStore change event, not in the same tick. The client side is held by
  `test/auth-client-session-token.test.ts`, the composable side by
  `test/session-token-guard.test.ts`.

### How Auth Cookies Work:
1. `setUser()` writes the cookie via both `useCookie().value` (for SSR sync) and `document.cookie` (for immediate availability)
2. On SSR, `useCookie` reads the cookie from the HTTP Cookie header, URL-decodes it, and parses the JSON
3. If `useLtAuth()` can't find a valid user in the cookie on the server, it initializes with `{user: null}` — this is intentional and correct
4. The `iam.session_token` httpOnly cookie (set by Better Auth) is the actual session identifier — `lt-auth-state` is a convenience cache for the client-side middleware

### Session User Merge (nest-server-only fields):
On session re-validation (`validateSession()` at app init / hard reload, and the passkey get-session fallback), `useLtAuth()` **merges** the Better-Auth session user onto the cached user of the SAME identity via the private `mergeSessionUser()`, instead of overwriting it. Consequences you must know:

- **nest-server-only fields persist across reloads.** Better-Auth's get-session returns only Better-Auth-owned fields (id/email/name + registered additionalFields). Fields it does not own (e.g. custom preferences like `leadTableColumns`) previously vanished on every reload; they now survive. If you built a workaround that re-fetched such fields after each reload, you can retire it.
- **Authorization fields are fail-closed.** `role`, `roles`, `banned`, `banExpires`, `banReason`, `emailVerified`, `twoFactorEnabled` always reflect the session — any of these the session omits is dropped from the merge (never kept stale), so a backend downgrade is reflected client-side. If your project adds its OWN authorization-relevant user field, either register it as a Better-Auth additionalField (so get-session returns it) or add it to the `AUTHZ_KEYS` list in `use-lt-auth.ts` — otherwise it could persist stale in the client cache.
- **Keep the cached user lean.** `lt-auth-state` is a non-httpOnly cookie sent on every same-site request and capped at ~4 KB by browsers. Because the merge keeps preference fields across reloads, large blobs on the user object can push the cookie over the limit — the browser then silently rejects the write and the next reload reads as a logout. `setUser` emits a dev-mode warning above ~3.5 KB; move large preference data off the user object and fetch it from an authenticated API.

### Admin Detection (`role` vs `roles`):
`useLtAuth().isAdmin` accepts BOTH user shapes, so one frontend works against either backend:

- **`@lenne.tech/nest-server`** registers `roles` as a *core* Better-Auth additionalField (`type: 'string[]'`, `defaultValue: []`). Its users carry `roles: ['admin']` and no singular `role`.
- **Better-Auth's admin plugin** uses the singular `role: 'admin'`.

`isAdmin` is `true` when `role === 'admin'` **or** `roles` contains `'admin'` (a union — either shape granting admin is sufficient). A malformed non-array `roles` (the `lt-auth-state` cookie is client-writable) degrades to `false` — it never throws and never fail-opens via `String.prototype.includes` substring matching. Matching is case-sensitive (`'admin'`, not `'Admin'`), identical to nest-server's own `hasRole(RoleEnum.ADMIN)`.

- `roles` is in `AUTHZ_KEYS`, so a backend-side admin revocation closes the admin UI on the next session re-validation instead of being masked by a stale cached array.
- The `auth.enableAdmin` module option toggles the Better-Auth **admin client plugin** (user-management calls like `admin.listUsers()`). It does NOT control `isAdmin` — role detection works regardless of that flag.
- **`isAdmin` is a UX gate, not an authorization boundary.** It reads the non-httpOnly `lt-auth-state` cache, which a user can edit. Render admin UI behind it; enforce admin rights server-side (`@Restricted(RoleEnum.ADMIN)`).

### Custom Auth Middleware Pattern:
```typescript
// CORRECT — read-only check, no cookie mutation
export default defineNuxtRouteMiddleware((to) => {
  // An unknown address is a 404, not a page to sign in for. Without this line a middleware that
  // guards everything sends it to the login page, and no visitor or crawler ever sees a 404.
  // Areas behind the login still redirect, so they do not reveal which addresses exist.
  if (to.matched.length === 0 && !/^\/(?:admin|app)(?:\/|$)/.test(to.path)) return;

  if (import.meta.client) {
    const cookie = document.cookie.split('; ').find(r => r.startsWith('lt-auth-state='));
    if (cookie) {
      const value = decodeURIComponent(cookie.split('=').slice(1).join('='));
      const state = JSON.parse(value);
      if (state?.user) return; // Authenticated
    }
  } else {
    const authCookie = useCookie<{ user: unknown } | null>('lt-auth-state');
    if (authCookie.value?.user) return; // Authenticated
  }
  return navigateTo('/auth/login');
});
```

## Social Sign-In (`signIn.social`, since 4.0.3)

`useLtAuth().signIn.social(params)` signs in through a provider the API configured
(`betterAuth.socialProviders` in nest-server; first use: Microsoft Entra ID as single sign-on).
`GET /iam/features` lists the enabled providers as `socialProviders`, which `useLtAuth().features`
holds. `useLtAuthClient().signIn.social` is the same call without the auth state. Parameters:
`LtSocialSignInParams` in `runtime/types/auth.ts`.

- **Redirect shape (no `idToken`): the page is left.** The answer is the provider's authorization
  URL and Better Auth's client navigates there; nothing is stored. The API's callback sets the
  session cookie and redirects to `callbackURL`, where the user arrives through `validateSession()`.
- **ID-token shape: signed in at once.** For an app inside a host that already knows the user
  (Microsoft Teams, a native shell). The answer is `{ token, user }`; the wrapper strips the session
  token, and `completeForwardedSignIn()` signs the user in on the cookie session and fetches the
  JWT from `/iam/token`, exactly as after 2FA. `withoutSessionToken` strips only `result.data`, as
  for 2FA: with `throw: true` (as `options` or in `fetchOptions`) the body comes back with the
  token, and a caller's `onSuccess` hook sees the answer before the token is removed.
  **nest-server 12.11.0 closes this shape by default** (`ID_TOKEN_NOT_SUPPORTED`). A project opens
  it per provider with `disableIdTokenSignIn: false`. The redirect shape is not affected.
- **`emailAndPassword` in `/iam/features`** (nest-server 12.11.0 or later): `false` means the API
  offers no sign-in with email and password. The starter's login page hides the form when it
  sees that; a missing field (older API) means on. `features` is a
  `Record<string, boolean | number | string[]>`, so no type in this module has to change.
- **Silent attempt: `additionalParams: { prompt: 'none' }`.** The provider answers without showing
  anything, and the way back without a provider session is `errorCallbackURL` with
  `?error=login_required` (or `interaction_required`). A page that starts the attempt on load must
  remember per tab that it tried, and must not try after an explicit sign-out; otherwise it loops
  or signs the user straight back in. nuxt-base-starter's login page shows the pattern.
- **`?error=` is a code; map it, never render the query.** The provider's own codes
  (`access_denied`, `consent_required`, …) and Better Auth's (`signup_disabled`, …) arrive there,
  next to an `error_description` anybody can write into a link.
- **`callbackURL` / `errorCallbackURL` must be absolute URLs of a trusted origin, never user
  input.** Same reasoning as `redirectTo` below: Better Auth resolves a relative value against the
  API origin, and `trustedOrigins` is the only check on the result. Build both from the app's own
  origin and a fixed path (`appUrl()` in the starters); a deep link goes into their query only after
  `safeRedirectTarget()`.
- **Nothing is hashed.** No credential travels, so the parameters go through unchanged; the
  wrapper changes only the answer. `test/auth-client-social-sign-in.test.ts`,
  `test/social-sign-in-session.test.ts` and the `signIn.social` case in
  `test/better-auth-contract.test.ts` (real better-auth client, stubbed `fetch`) hold this.

**An inline image never reaches the auth state.** Better Auth's Microsoft provider stores the
profile photo in `user.image` as a `data:` URL. In `lt-auth-state` a few KB of it push the cookie
past the browser's 4096 bytes, the browser drops it without an error, and the next page load reads
as a logout (with a silent sign-in on the login page: a loop through app, API and provider). Every
writer of the auth state goes through `toLtStoredAuthState()` in `lib/auth-state.ts`, which leaves a
`data:` image out at any size and keeps an `http(s)` URL or a path; `user.value.image` is then
`undefined`, and an app reads the photo from `GET <basePath>/get-session`. An API that does not need
the photo sets `disableProfilePhoto: true` on the Microsoft provider. A new writer of the auth state
uses the same function. `test/auth-state-inline-image.test.ts` emulates the browser's limit.

## Two-Factor Codes by E-Mail (nest-server 12.20.1)

nest-server's `betterAuth.twoFactor.otp` (off unless configured) mails a sign-in code as the second
factor. The client half: `twoFactor.sendOtp()` / `verifyOtp()` on both clients, and
`useLtAuth().twoFactorMethods`. Tests: `test/two-factor-otp.test.ts`, the `verifyOtp` cases in
`test/session-token-guard.test.ts` and `test/auth-client-session-token.test.ts`, and the real
routes in `test/better-auth-contract.test.ts`.

- **`twoFactorMethods` is what the sign-in answer named for this user, never what the API
  offers.** A user with an authenticator app is named `totp` alone, and `send-otp` answers
  `{ status: true }` without mailing anything (the mailbox also receives the password reset, so
  nest-server keeps those users on the app unless `otp.offerToTotpUsers`). A page that offered the
  code from `features.twoFactorMethods` would have them wait for a mail that never comes. The
  features list is only the fallback for a 12.20.1 answer that could not name them; an answer
  without a list from an older API means `['totp']`.
- **Shared `useState`, emptied by a finished sign-in (second factor, passkey, social), a sign-in
  that did not wait, failed or threw, a sign-up and `signOut()`** (as ng-base). Not by `clearUser()`: the 401 interceptor calls it, and a stale cached
  user must not empty the list on the 2FA page.
- **`verifyOtp` goes through `storingAnswerJwt(withoutSessionToken(…))` and
  `completeForwardedSignIn()`, exactly as `verifyTotp`.** Better-Auth answers it with the session
  token; nest-server's forwarded-route policy turns it into a JWT where the body may carry one.
- **`verifyOtp`'s type is `verifyTotp`'s, on purpose.** A page picks one of the verify methods
  and calls the result; TypeScript refuses that call for a union of differing generic signatures
  (`test/auth-types.test-d.ts`).
- **`useLtAuth().twoFactor.enable` stores `twoFactorEnabled: true` only on a `{ method: 'otp' }`
  answer**, behind the sign-out epoch. The authenticator app is on only after `verifyTotp`, so its
  answer changes nothing, as before.

## Password Handling: Reset, Change, and Client-Side Hashing

**Every password leaves the browser SHA256-hashed.** `auth-client.ts` wraps each Better-Auth
method that carries a credential and substitutes that one field with its digest;
`@lenne.tech/nest-server` hashes the received value again on its side. The two ends agree only
because both do this — which is why a hand-rolled call is not a style choice but a way to lock
a user out of their own account.

### Use the composable. Never hand-roll the flow.

`useLtAuth()` exposes the whole set — `changePassword`, `requestPasswordReset`, `resetPassword`
(since 1.16.0) — alongside `signIn` / `signUp`. Reach for `useLtAuthClient()` only for surfaces
the composable does not carry (`twoFactor.*`, `admin.*`, `passkey`); that client hashes too.

What went wrong when a project did otherwise: `useLtAuth()` offered `changePassword` but neither
reset method, so a reset page was built directly against `$fetch`, the client-side hashing was
forgotten, and the backend stored `scrypt(plaintext)` while sign-in verified
`scrypt(sha256(plaintext))`. The password the user had just chosen did not work, and nothing in
either log said why. The gap in this composable is what created that workaround.

```typescript
const { requestPasswordReset, resetPassword } = useLtAuth();

// Step 1 — send the mail. `redirectTo` MUST be absolute (see below).
await requestPasswordReset({
  email,
  redirectTo: new URL('/auth/reset-password', config.public.siteUrl).toString(),
});

// Step 2 — on the reset page, with the token from the query string.
await resetPassword({ newPassword, token });
```

### `redirectTo` must be absolute, and must never come from user input

Better Auth resolves it against the **API** origin (`new URL(callbackURL, ctx.baseURL)`). A
relative value therefore lands on the API host, where the route does not exist: 403
`INVALID_REDIRECT_URL`, no mail sent, nothing visible in the browser. It fails silently.

**It also carries a live single-use reset token.** An attacker-chosen value is account takeover,
not a phishing redirect — so never build it from `route.query`, a referrer, or a form field.
The only thing holding it back is the server's `trustedOrigins` allowlist; a project that
widens that (or sets a wildcard) removes the last barrier. In lt starter projects `appUrl()`
(from the starter's `app/utils/app-origin.ts`, not from this package) builds one and throws
rather than returning something relative; elsewhere use `new URL(path, siteUrl).toString()`.

### Password length is enforced by YOUR form — the server cannot do it

better-auth checks `minPasswordLength` against the value it **receives**
(`api/routes/password.mjs`). Because this library hashes first, that value is always a 64-character
hex string, so the check passes trivially on every path. nest-server 11.38.0 adds a raw-value
length check for plaintext clients, and it deliberately skips anything matching `^[a-f0-9]{64}$`
— i.e. skips us.

This is a consequence of client-side hashing, not a bug in either backend, and there is nothing to
"fix" server-side. **A minimum length must live in your form schema** (the starters use
`v.minLength(8)` on register, setup and reset). If someone later removes that rule reasoning that
"the server validates it", nothing will catch it.

### `admin.*` is passed through UNHASHED — an armed trap, not a live one

`admin.createUser` (`password`) and `admin.setUserPassword` (`newPassword`) are the only
passwords this library does **not** hash. (The setup token of `useSystemSetup().initSetup()` is
unhashed too, by design — see "First Admin Setup" below.)

Today that is harmless: `@lenne.tech/nest-server` does not register better-auth's `admin()`
plugin and has no option to enable it, so those routes 404. Until DEV-4076 `auth.enableAdmin`
defaulted to `true`, so the admin *client* plugin was registered in every consuming project — a
trap armed and waiting for a server that answers. It now defaults to `false`, and `useLtAuth()`
warns once when a project switches it on while `/iam/features` reports no admin plugin
(`warnLtAdminPluginUnserved`). Do not flip the default back without the lock-step below.

**Enabling `admin()` server-side is therefore a lock-step change across both repos in one
release:** the two routes join nest-server's password-normalisation table, and these two methods
get `ltSha256` wrappers here. Doing only the server half creates accounts whose password nobody
can ever log in with, with no error anywhere. Hashing here pre-emptively is equally wrong — it
would build a client expectation the server does not answer.

### If you add a wrapper that hashes something

Add it to both guards. `test/auth-client-hashing.test.ts` asserts the actual request payload;
`test/auth-client-param-forwarding.test.ts` keeps the source-level half. A hashing wrapper
replaces ONE field and forwards the rest — `{ ...params, password: hashed }`. Never
`{ password: hashed }` (drops `revokeOtherSessions`, `redirectTo`, `method`, `issuer` — all
shipped defects), and never `{ password: hashed, ...params }`, which looks almost identical and
puts the **plaintext** back on the wire.

## First Admin Setup: the HTTP init is closed on deployed stages

Since nest-server 12.4.0 the anonymous `POST /system-setup/init` is open only in `local`, `ci` and
`e2e`. A deployed API refuses it with 403 (`LTNS_0053`) unless `systemSetup.httpInit` releases it,
optionally behind a setup token (`LTNS_0054` when wrong). `GET /system-setup/status` reports
`httpInitEnabled` and `httpInitTokenRequired`; `useSystemSetup()` exposes both.

- **The middleware does not redirect when `httpInitEnabled === false`.** That is deliberate, not a
  bug: a redirect would hold every visitor on a page whose only action fails, and the login would be
  unreachable. The setup page itself must show the notice ("first admin comes from the
  configuration") instead of the form.
- **The token is a header (`X-System-Setup-Token`), unhashed, never a body field.** Unlike the
  passwords, it is not hashed: the server compares it as given. Do not add it to the SHA256
  wrappers.
- **A missing field means an API before 12.4.0**, which accepts the HTTP setup: `httpInitEnabled`
  reads `true`. The server's 403 is the boundary, the flag is UX. Only a 200 without the field
  counts as old; a failed status read leaves both values unchanged (`null` initially).
- **After a 403 from `initSetup()` the composable re-reads the status** before rethrowing, so the
  page switches to the notice or the token field when the API was restarted with another
  configuration. Pass the error itself to `translateError(error)`: the `#LTNS_` code is in the
  body, `error.message` holds only the transport line.

## Package Entry Points (DEV-4079)

- **npm `.`** is `dist/module.mjs`, built from `src/module.ts`: the module and every type
  (`export type * from './runtime/types'`). Runtime values come from auto-imports or `./lib`;
  `./testing` holds the Playwright helpers.
- **`src/index.ts` is the entry of the VENDORED core, not dead code.** npm mode never builds it,
  but the lt CLI copies it to `app/core/index.ts` and rewrites `from '@lenne.tech/nuxt-extensions'`
  to `app/core`. Deleting it breaks every type import of a vendored project. It re-exports whole
  barrels (`export *`); never turn it back into a hand-written list, which lost three composables.
- **Every package `src/` imports is declared**, as a dependency or a peer. A package that is only
  there when the project installs it is an optional peer, with a stub alias in `module.ts` if it is
  imported statically (`test/optional-peers.test.ts`).
- **One declaration per type** under `src/runtime/types`. `test/package-exports.test.ts` holds
  the last three rules.

## Versioning (since 4.0.0)

**MAJOR is the Nuxt major, and nothing else moves it.** `4.x` is the line for Nuxt 4. A MINOR is a
change a project has to act on when it updates (behaviour, code or configuration) and always comes
with a migration guide; a PATCH is a fix or addition it takes as it is. The same scheme as
nest-server (major = NestJS) and ng-base (major = Angular). Full rules and the release steps:
`.claude/rules/versioning.md` (in the repository, not in the npm package).

- **A breaking change is a MINOR.** Never raise the major for it, however big the change feels.
- **2.x and 3.x do not exist.** 4.0.0 follows 1.28.0 directly: 1.x was the Nuxt 4 line, but its
  major did not say so. Older docs here saying "the major digit tracks Nuxt (1.x is Nuxt 4)" mean
  that offset.
- **When updating a project, read the migration guide of every MINOR in between**
  (`migration-guides/<from>.x-to-<to>.0.md`, from 1.x: `1.x-to-4.0.0.md`). A caret range takes
  MINORs, so the starters pin the exact version.

## Error Translation: loaded after mount (DEV-4078)

`plugins/error-translation.client.ts` starts `loadTranslations()` in `app:mounted` and does not
await it. `test/error-translation-loading.test.ts` holds both halves.

- **Never make the plugin async again, and never start the load before the mount.** Awaited, it
  held back every client start for one API request. Started early but not awaited, it races
  hydration: the server renders the developer message (it loads no translations), and
  translations arriving before hydration render another text on the client.
- **Loads are shared per Nuxt app and locale** (`inFlightLoads`), and `isLoading` is shared
  state. A second caller waits for the request in flight instead of returning before the
  translations are there. A load for another locale is never swallowed by one in flight.
- **Until the load is done, `translateError` returns the developer message.** That is the
  documented fallback, not a bug. `loadTranslations()` never rejects; a failure is logged, and
  the next call tries again.
- **SSR translates nothing by default** (one request and the whole table in every payload). The
  README shows the opt-in: a project's own `.server` plugin awaits `loadTranslations()`, and the
  payload carries the state to the client. It needs `@nuxtjs/i18n`, so both sides pick the same
  locale.

## Form Label Repair

**The defect:** Nuxt UI's `FormField` derives the label's `for` and the control's `id` from one
`useId()` call. When `useId()` diverges between server and client, the control's `id` is
force-patched on hydration (vuejs/core#9083) while the label's `for` — a prop on reka-ui's
`Label` component — is not. The label keeps the stale value and the association breaks.

**What this module adds:** `runtime/plugins/form-label-association.client.ts` repairs three
associations inside Nuxt UI fields whose label no longer resolves — `<label for>`,
`aria-labelledby` on group roots, and `aria-describedby` on controls — at `app:mounted`, for a
bounded window afterwards (`maxRepairMs`, default 1500 ms), and via a `MutationObserver` for
subtrees that hydrate later (`observeDeferred`, default on).

**What this means when you debug a consuming project:**

- **A `for` / `aria-labelledby` / `aria-describedby` that changes after mount is this plugin, not
  a bug.** It logs once per page in development, naming the repaired fields. Repaired labels
  carry `data-lt-label-repaired`.
- **`aria-describedby` is the one people miss.** The error container's id IS force-patched on
  hydration; the reference to it is not, so validation errors are visible but never announced
  (WCAG 3.3.1 / 3.3.3). If a project reports "screen reader stays silent on form errors", check
  whether this plugin is disabled before looking anywhere else.
- **It refuses to guess.** The `for` repair fires only when the field holds exactly one eligible
  control. Groups get `aria-labelledby` instead — a `for` on a `<div role="radiogroup">` is inert
  however carefully it is chosen.
- **`disabled` and `readonly` fields ARE repaired**, and must stay that way. They are rendered
  and announced, so WCAG 1.3.1 / 4.1.2 apply unchanged; WCAG's only carve-out for inactive
  components is contrast. Excluding `disabled` was tried in 1.13.0 and reproduced the very defect
  the plugin repairs on every read-only form — and additionally mis-bound partially disabled radio
  groups, so a click on one caption selected a different option.
- **`[data-hidden]` alone does NOT mean "reka proxy".** The missing `id` is what means that.
  `UFileUpload` renders the user's real file input through the same mechanism and stamps the
  field id on it — excluding it unqualified takes out the field's only control.
- **Only Nuxt UI's own field labels are touched** (`label[data-slot="label"][for]`). Labels your
  application wrote are never rewritten, and naming the application set itself is never
  overwritten.
- **Never assert on a generated `for` or `id` value** in tests. Assert on the accessible name —
  the ids come from `useId()` and are neither stable nor meaningful, and this plugin rewrites them.
- **If you change a selector in that file, run the mutation check.** `test/upstream-dom-contract.test.ts`
  pins what reka-ui and @nuxt/ui actually render (both are devDependencies for exactly this
  reason); `test/form-label-association.test.ts` pins our own pairing rules. Every guard has a
  case that fails when the guard is removed. The 1.13.0 defect shipped because a fixture was
  invented rather than observed, and the invented selector matched the invented fixture.
- This is a **stopgap** for a framework-level divergence. Opt out with
  `ltExtensions.formLabelAssociation.enabled: false`.

## Pre-Hydration Input Preservation

**The defect:** until Vue hydrates a server-rendered `<input>`, it carries no framework
listener. Text typed in that window goes into the DOM node, the `input` event reaches nothing,
and `v-model`'s mounted hook then overwrites it. The entry is **erased, not delayed**. It is
load-dependent, so it hides in development.

**Vue already fixes most of it.** Since 3.5.41 (vuejs/core#14411) Vue adopts the typed value
into the model on hydration — but only for `type="text"` and `textarea`. `email`, `password`,
`tel`, `url`, `search` and `number` are still erased. Upstream tracking: vuejs/core#15210.

**What this module adds:** `runtime/plugins/pre-hydration-input.client.ts` snapshots edited
fields at `app:beforeMount` and restores them at `app:mounted`, dispatching a synthetic
`input` event so `v-model` adopts the value.

**What this means when you debug a consuming project:**

- **Do not add a `readonly`-until-mounted guard to inputs.** It was tried and removed: it makes
  the field look usable while silently refusing, suppresses browser autofill (`readonly` is the
  documented technique for exactly that), makes screen readers announce "read only" with no
  announcement when it flips back, and stops mobile browsers raising the on-screen keyboard.
- A field is treated as edited when `value !== defaultValue`, so server-pre-filled values are
  never restored over a legitimate change made during hydration.
- Each field is restored at most once; a later programmatic clear is not undone.
- This is a **stopgap**. When Vue widens its gate, delete the plugin —
  `test/pre-hydration-input.test.ts` pins the current behaviour and will fail on the types Vue
  takes over.
- Opt out with `ltExtensions.preHydrationInput.enabled: false`.

## security.txt (RFC 9116)

`ltExtensions.securityTxt.enabled: true` serves `/.well-known/security.txt`. Contact defaults to
`mailto:security@lenne.tech`. Builder: `runtime/server/lib/security-txt.ts` (pure, tested in
`test/security-txt.test.ts`). Route: `runtime/server/routes/security-txt.ts`.

- **Do not replace it with a static file in `public/`.** `Expires` is computed per request so it
  never runs out between deployments. A static file expires silently, and scanners drop it.
- **Do not register it with a method.** `addServerHandler` without `method` answers HEAD too;
  scanners probe with HEAD.
- **Values live in the server-only runtime config** (`runtimeConfig.ltExtensions.securityTxt`), so
  `NUXT_LT_EXTENSIONS_SECURITY_TXT_*` overrides them per stage. `enabled` is build-time only.
- **`Canonical` from the request host only via the `hosts` allowlist.** The host is a request
  header; anything not listed must never reach the file.
- **No list defaults in `defaultOptions`.** `defineNuxtModule` merges them with `defu`, which
  concatenates arrays: a default `['de', 'en']` turned a project's `['en']` into `en, de, en`. Set
  list defaults where the option is read. `test/security-txt.test.ts` runs the real merge.
- **A contact that is not a `mailto:`, `https://` or `tel:` URI counts as blank**, so a bare address
  ends in a 404 rather than a file scanners reject. If a project reports a 404 with the option on,
  check the contact first.
- For a customer project, ask whether reports go to lenne.Tech or the customer before enabling it.
- **No `tsconfig.json` under `src/runtime`.** Vendoring copies that tree one level deeper, so a
  relative `extends` points at nothing, and `oxlint --type-aware` then stops every vendored project's
  `check` with `Invalid tsconfig`. Nitro code is typechecked through the root `tsconfig.server.json`.
  No gate here runs in vendor mode, so `test/vendored-core.test.ts` holds this.
- **nuxt-base-starter lints `app/core/**` with a subset of the plugins in `.oxlintrc.json`, never
  more**, and `lint` here runs with `--deny-warnings`. A plugin only the starter applies reports its
  warnings in every generated project after the release; the 1.24.0 smoke test found three. A plugin
  the starter wants for `app/core/**` is added here first. `check:vendored-core` (part of `check`)
  holds this: it copies `src/` into a temporary `app/core/` the way `lt fullstack init` does and lints
  it with the template's current `.oxlintrc.json` from GitHub, `--deny-warnings`. Red without a change
  here means the template now applies more to the core; offline it fails rather than passing unseen
  (`LT_TEMPLATE_OXLINTRC=<path>` lints against a local copy).
- **A version this repository shares with nuxt-base-template is raised in the template first.**
  `lt fullstack init` raises every shared version to this repository's when that is newer, so a
  vendor-mode project gets versions the template's own `check` never ran with: vue-tsc 3.3.14 broke
  a template component after 1.24.0, partly with exit 0. `check:template-pins` (part of `check`)
  applies the CLI's rule to the template's `package.json` on GitHub and fails on every version
  vendoring would raise. When it does, raise the version in nuxt-base-starter (whose `check` runs
  the type check, lint and tests with it), or keep this repository on the template's version until
  then. Offline it fails; `LT_TEMPLATE_PACKAGE_JSON=<path>` compares against a local copy.
  The stack publishes this repository before the starter, so a release here must not wait for the
  template: `scripts/template-pins-pending.json` allows one named version per package until the
  starter release that brings the template along (`"vue-tsc": { "to": "3.3.15",
  "templateFollowsIn": "2.38.0" }`). That release coming out without it fails `check`, and so does
  an entry nobody needs any more: remove it once the template has the version.
- **The `nuxt/schema` blocks in `runtime/types/module.ts` augment `PublicRuntimeConfig` and nothing
  else.** Vendoring turns them into project source, where they cause TS2310, and the cli removes a
  block only while it holds that one interface. Type server-only config where it is read.
- **`src/module.ts` never assigns to `nuxt.options.runtimeConfig.public.ltExtensions` directly.**
  Without the augmentation the target is the type Nuxt generates from the values, where
  `tenant.roleHierarchy` is `{ member, manager, owner }`: a direct assignment of
  `Record<string, number>` failed `typecheck` in every vendor-mode project from 4.0.9 to 4.1.0
  (TS2322), unseen here because npm mode never type-checks this file. The object is typed against
  `LtExtensionsPublicRuntimeConfig['ltExtensions']` and handed over with `Object.assign`
  (`test/vendored-core.test.ts`).

## Compression

`runtime/server/plugins/html-compression.ts` compresses server-rendered pages, and the module sets
`nitro.compressPublicAssets` when the project does not. Rules: `runtime/server/lib/html-compression.ts`,
tested in `test/html-compression.test.ts`; `check:consumer` (part of `release`) proves it on the built server.

- **Never compress a page that belongs to a visitor (BREACH).** Session, token or CSRF cookie,
  `Authorization`, a token in the query, `/app`, `/admin`, `/auth`: uncompressed. In a project, a page
  with personal data or a token outside of that goes into `htmlCompression.excludePaths`.
- **The auth state is judged by content, not by name.** `useLtAuth()` writes `lt-auth-state` with
  `user: null` for anonymous visitors too.
- **On `beforeResponse`, never on `render:response`.** An `swr` / `isr` route renders inside Nitro's
  cache, without `Accept-Encoding` and cookies, and the body is stored as JSON.
- **Only a real `ServerResponse`.** A server route that fetches a page of its own app reads the body
  without decoding it.
- **Node server presets only, decided in `nitro:init`.** Earlier the preset is not known; serverless
  and edge platforms compress themselves, and some of them turn a binary HTML body into text.
- **No list defaults for `excludePaths` or `imageVariants.widths` in `defaultOptions`** (`defu`
  concatenates, see security.txt).

**Image widths:** nest-server answers a `?w=` outside its list with 400, so `getImageUrl()` rounds up
to an offered width. Never build `?w=` by hand.

## Lists, Confirm Dialog, Unsaved Changes

`useLtList()` (logic) and `<LtDataTable>` (Nuxt UI's `UTable` around it), `useLtConfirm()`,
`useLtUnsavedChanges()`, `useLtConfirmLeave()`. Usage: README. **The table is on trial, not the default**: use it for simple lists
(search, sort, paging, selection) where it fits. A complex table stays in its project, and an existing one is
never rebuilt onto this; whatever changes for its users needs the customer's consent.

Tests: `test/use-lt-list.test.ts`, `test/list.test.ts`, `test/unsaved-changes.test.ts`, and `test/ui` (own
`vitest.ui.config.ts`), which renders with the real Nuxt UI and a real router.

- **Unused, they cost a project no JavaScript.** Never register them globally, import them in a plugin or
  add a required dependency for them. `check:consumer` fails when a trace is in the bundle of an app that
  uses none.
- **Nuxt UI is an optional peer.** Below 4.13 or without it, `LtDataTable` is
  `LtDataTableUnavailable.vue`, which says what is missing (`test/list-module.test.ts`). The dialog and
  `useOverlay` are imported with the first question, never at the top of a file.
- **Selection by key, never by position.** After a reload a position is another record; projects deleted
  the wrong rows that way. `:get-row-id` and the throwing `keyOf()` hold this.
- **An overtaken answer is dropped, a failed reload keeps the rows.** Loading, error, no data and no
  results stay four states.
- **Input is lost only when it was saved or given up.** `useLtUnsavedChanges()` answers "stay" whenever
  something goes wrong, the question itself included, and does not trust a `save` that returned while
  there are still changes: many catch their error and return.
- **After an answer the guard is open for that one navigation only**, and closes again when the navigation
  ends, in an error too (`router.onError`; `afterEach` does not run then). It counts only for the input it was
  given for (the serialized state), so what is typed during a slow navigation is asked about.
- **The open forms are kept per Nuxt app** (`ltUnsavedForms()`), never in one module-level list, and are
  registered in the browser only. ng-base has the same behaviour and texts (`LtUnsavedChangesRegistry`).
- **`rowTo` is untrusted**: it may hand on a stored address. Only paths of the app become a link.
- **A new option needs two projects with opposite needs**; anything else is a slot.

## Transition Components and Tailwind 4

The components are the only place this module uses Tailwind classes.

- **Tailwind 4 syntax: `duration-(--start-duration)`, never `duration-[--start-duration]`.**
  Tailwind 4 compiles the v3 shorthand to `transition-duration: --start-duration`, which the browser
  drops: the fade ran in 0 s and the duration props did nothing (DEV-4071).
  `test/transition-classes.test.ts` compiles every class with the stack's Tailwind version.
- **npm mode needs a `@source` line** for `node_modules/@lenne.tech/nuxt-extensions/dist/runtime` in
  the stylesheet that imports Tailwind (README, "Transition Components"). Nuxt UI only adds the
  layers' `app` directories, without a hook a module could use. A missing `@source` path is
  ignored, so the line is harmless in vendor mode.

## Development Rules

1. **ALWAYS read source code** in `dist/runtime/` to understand available composables and components
2. **Use `useLtAuth()`** for authentication — never implement auth manually. This includes the
   password-reset flow: passwords are SHA256-hashed client-side, and a hand-rolled call that skips
   that step desynchronises the two credential stores and locks the user out (see "Password
   Handling" below).
3. **Check existing composables** before creating new ones — this module may already provide what you need
4. **Peer dependencies** (`better-auth`, `@better-auth/passkey`, `tus-js-client`) must be installed in the consuming project.
   `better-auth` and `@better-auth/passkey` are pinned to **`>=1.7.16 <1.8.0`** — deliberately not a caret.
   **They move in lock-step with `@lenne.tech/nest-server`.** better-auth is one protocol with two ends;
   this module is the client end, nest-server the server end, and both declare the *same* narrow range.
   Raising it means raising it in **both** framework repos and pinning the new version in **both** starters,
   in one release. Never half of it, not even "just to unblock the frontend" — a split resolves as api on one
   minor and app on another, 2FA activation fails at runtime, and *both* repos' `check` stays green because
   each is internally consistent and only the assembled workspace has both halves.
   `test/peer-dependency-ranges.test.ts` guards the declared range against the version actually tested;
   `test/better-auth-contract.test.ts` pins the consumed better-auth surface.
5. **AI types collision pitfall:** `LtAiPromptInput` is the CRUD input for the user-facing `LtAiPrompt` entity (used by `useLtAiPrompts().create/update`). The execution payload for `useLtAi.prompt()` / `.promptStream()` is `LtAiPromptRunInput`. Do not conflate them.
