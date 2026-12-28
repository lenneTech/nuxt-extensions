# @lenne.tech/nuxt-extensions

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

Reusable Nuxt 4 composables, components, and Better-Auth integration for lenne.tech projects.

## Quick Start

> **Want to start a new fullstack project?**
>
> Use the [nuxt-base-starter](https://github.com/lenneTech/nuxt-base-starter) (Frontend)
> together with the [nest-server-starter](https://github.com/lenneTech/nest-server-starter) (Backend)
> to initialize a complete fullstack project with this package pre-configured.
>
> Both starters are designed to work seamlessly together and serve as
> **reference implementations** showing how to use all features in a real application.
>
> **Quick initialization:**
> ```bash
> npx @lenne.tech/cli fullstack init my-project
> ```

## Requirements

| Dependency | Required version | Notes |
|---|---|---|
| Node | `>= 22` | |
| Nuxt | `^4.0.0` | |
| `better-auth` | `>=1.7.16 <1.8.0` | **required peer** — pin it, see below |
| `@better-auth/passkey` | `>=1.7.16 <1.8.0` | optional peer, passkey/WebAuthn only |
| `tus-js-client` | `>=4.0.0` | optional peer, resumable uploads only |
| `@nuxt/ui` | `>=3.0.0` | optional peer: toasts of `showErrorToast` and the auth flows; without it they go to the console. `<LtDataTable>` needs `>=4.13.0`, `useLtConfirm()` and the dialog of `useLtUnsavedChanges()` `>=4.0.0` |
| `tailwindcss` | `>=4.0.0` | optional peer, for the components (Tailwind 4 class syntax, see "Transition Components") |
| `@lenne.tech/nest-server` | `>= 11.37.0` | **only if you use the backend** — see the lock-step rule |

**Why `better-auth` is pinned to one minor line, and why you must not widen it:**
better-auth is one protocol with two ends. This module is the client end and
`@lenne.tech/nest-server` is the server end, and they must resolve the **same**
better-auth minor. better-auth breaks in *minor* releases — 1.7 removed subpath
exports and changed the 2FA response shape — so a caret (`^1.7.16`) would re-open the
hole at 1.8. If the api and the app drift apart, 2FA activation fails at runtime with a
generic client error while **both** projects' checks stay green: each is internally
consistent, and only the assembled workspace has both halves.

Raising better-auth therefore means raising it in `@lenne.tech/nest-server` **and**
`@lenne.tech/nuxt-extensions` in one step.

**Why the floor is 1.7.16:** better-auth 1.7.16 closes twelve advisories published on
2026-11-03. Among those that reach a typical lt project: a social sign-in can treat an unverified
provider email as verified
([GHSA-9hm7-xhfp-cx58](https://github.com/better-auth/better-auth/security/advisories/GHSA-9hm7-xhfp-cx58)),
revoked sessions can stay valid with secondary storage or the cookie cache
([GHSA-fvxx-76fc-893x](https://github.com/better-auth/better-auth/security/advisories/GHSA-fvxx-76fc-893x)),
email-change links stay valid after the address changes hands
([GHSA-hwq2-v29r-p69r](https://github.com/better-auth/better-auth/security/advisories/GHSA-hwq2-v29r-p69r)),
and passkey verification does not enforce origin or user verification
([GHSA-gv75-j3v8-3crm](https://github.com/better-auth/better-auth/security/advisories/GHSA-gv75-j3v8-3crm)).
It also pins better-call 1.4.5, which closes
[GHSA-23w8-wx9r-vm57](https://github.com/better-auth/better-call/security/advisories/GHSA-23w8-wx9r-vm57)
(high, shared router context). That one is a second layer only: better-auth's own handler builds a
fresh router per request, so the flaw is not reachable through it. Older flaws stay behind the
floor too: before
1.7.12 better-auth verifies JWTs with the algorithm named in the token's own header
([#11925](https://github.com/better-auth/better-auth/pull/11925)), and below 1.7.7 the OAuth
state can be used as a magic link to sign in as another user
([GHSA-965c-763c-88jm](https://github.com/better-auth/better-auth/security/advisories/GHSA-965c-763c-88jm),
critical). All of these are in the server end, so your API must run 1.7.16 too
(`@lenne.tech/nest-server` 12.3.1 declares the same range), and the pin below keeps both halves
on it.

## Installation

```bash
npm install @lenne.tech/nuxt-extensions better-auth@1.7.16
# Optional: For passkey support
npm install @better-auth/passkey@1.7.16
# Optional: For TUS file uploads
npm install tus-js-client
```

In a fullstack monorepo, pin it workspace-wide so the api and the app cannot drift:

```yaml
# pnpm-workspace.yaml
overrides:
  better-auth: 1.7.16
  '@better-auth/passkey': 1.7.16
  '@better-auth/core': 1.7.16 # the api of nest-server-starter projects depends on it directly
```

## Versioning

Since 4.0.0 the version follows the scheme of `@lenne.tech/nest-server` and `@lenne.tech/ng-base`:

| Part | Meaning |
|---|---|
| **MAJOR** | The Nuxt major this module is built for: `4.x.x` = Nuxt 4. It moves only with Nuxt. |
| **MINOR** | A change you have to act on when you update (behaviour, code or configuration), always with a migration guide in [`migration-guides/`](./migration-guides). A breaking change is a minor. |
| **PATCH** | A fix or addition you can take as it is. |

**2.x and 3.x do not exist.** 4.0.0 follows 1.28.0 directly; 1.x was already the Nuxt 4 line. Coming
from 1.x, read [`migration-guides/1.x-to-4.0.0.md`](./migration-guides/1.x-to-4.0.0.md).

**Pin the exact version** (`npm install --save-exact @lenne.tech/nuxt-extensions`), as the starters
do: a caret range takes minors, which are exactly the changes you have to act on.
[nuxt-base-starter](https://github.com/lenneTech/nuxt-base-starter) carries the same version as the
nuxt-extensions release it pins.

## Features

- **Better-Auth Integration** - Login, 2FA, Passkey/WebAuthn, sign-in through social providers (SSO)
- **Cookie session by default** - JWT mode only when the API opts in (`jwt: true` in `/features`)
- **TUS File Upload** - Resumable uploads with pause/resume
- **Offline Sync** - Read and write offline, reconcile with the nest-server sync module (opt-in)
- **Lists and tables** - search, sort, paging, selection and error states in the browser or on the API
- **Confirm dialog and unsaved changes** - ask before an action, and before input is lost
- **Transition Components** - Ready-to-use Vue transition wrappers
- **i18n Support** - English and German translations (works without i18n too)
- **security.txt** - Opt-in RFC 9116 file that never expires between deployments
- **Compression** - Brotli and gzip for public pages and the built JS and CSS, on by default
- **Image variants** - `srcset` and smaller image URLs for nest-server's `file.imageVariants`
- **Auto-imports** - All composables and components are auto-imported
- **Pre-hydration input preservation** - text typed before hydration is kept, not erased
- **Form label repair** - restores `<label for>` associations that hydration breaks

## Environment Variables

| Variable | Context | Description |
|----------|---------|-------------|
| `NUXT_PUBLIC_API_URL` | Client + Server | Public API URL. Primary way to configure the API endpoint. Used for client-side requests and as SSR fallback. |
| `NUXT_API_URL` | Server only | Internal API URL for SSR requests. Use when the backend has a private network address that should not be exposed to the client. |
| `NUXT_PUBLIC_API_PROXY` | Client | Set to `true` to enable the Vite dev proxy. Routes client requests through `/api/` for same-origin cookies. **Only for local development.** |

### How URL Resolution Works

All environment variables are resolved **at runtime** (not build time). This means you can build a Docker image once and deploy it to different environments by changing env vars — no rebuild needed.

**SSR fallback chain:**
`NUXT_API_URL` → `NUXT_PUBLIC_API_URL` → `auth.baseURL` (from nuxt.config.ts) → *(unset)*

**Client fallback chain (no proxy):**
`NUXT_PUBLIC_API_URL` → `auth.baseURL` (from nuxt.config.ts) → *(unset)*

**Client with proxy (`NUXT_PUBLIC_API_PROXY=true`):**
All requests go to `/api/{path}` — the Vite dev proxy forwards them to the backend.

> **No implicit `localhost` default.** If none of the sources above is set, there is **no** built-in fallback URL: API paths stay relative (e.g. `/iam/token`) and resolve against the app origin, so auth and setup calls 404 unless the app is served behind a same-origin reverse proxy. The module logs a one-time warning (`[LtExtensions] No API URL configured…`) at app init and on the first API call. Always set `NUXT_PUBLIC_API_URL` (and optionally `NUXT_API_URL` for SSR).

> **Security:** `NUXT_API_URL` is never exposed to the client bundle. It stays in `runtimeConfig.apiUrl` (server only). This is important when using internal network addresses like `http://api.svc.cluster.local`.

> **URLs that end up in HTML: `buildLtPublicApiUrl()`, never `buildLtApiUrl()`.** During SSR `buildLtApiUrl()` (and `getLtApiBase()`) return `NUXT_API_URL`, because they build the URLs the server requests itself. Rendered into a `src`, `href`, `srcset`, a CSS `url()` or a `useState` value, that internal address reaches every visitor's HTML, and images and downloads break in production only, where it differs from the public one. `buildLtPublicApiUrl()` (auto-imported, also exported from `/lib`) and the file links of `useLtFile()` use the browser's address during SSR too:
>
> ```vue
> <img :src="buildLtPublicApiUrl(`/users/${user.id}/avatar`)" alt="">
> ```

> **SSR requests reach the API with the app server's address, never the visitor's.** The server sends them itself, so no proxy can add the visitor's IP: over `NUXT_API_URL` they skip the reverse proxy and carry no `X-Forwarded-For`, and over the public URL the reverse proxy writes the app server's own address. Better Auth's key is then `<app server address>|<path>`, or `no-trusted-ip|<path>` over `NUXT_API_URL` when nest-server does not pass `request.ip` on (before 12.15.4, or without `trustProxy`). Either way Better Auth counts them in one rate-limit bucket per path for all visitors together, and nest-server's IP-keyed limiters see the app's address for every one of them. By default in production a Better Auth bucket answers 429 once it has counted 100 requests without a 10-second pause between two of them, so steady traffic fills it at any rate. So:
>
> - **Do not call a Better-Auth route in SSR code that every visitor can trigger**, such as a global route middleware that asks `<basePath>/get-session` whenever `lt-auth-state` claims a user. Ordinary traffic fills the bucket on its own, and since that cookie can be forged, anybody can fill it faster; the 429 then hits every visitor's server render. On the server, read the auth state the way `useLtAuth().validateSession()` does (the cookie only; the browser checks the session). Where the server really needs the session, ask nest-server's `GET <basePath>/session`, which nest-server serves itself, outside Better Auth's limiter (its own `betterAuth.rateLimit` skips it by default).
> - **Do not forward a client IP from SSR yourself** unless the API trusts that hop (nest-server's `trustProxy`) and the header carries exactly one address, taken from the right of the incoming `X-Forwarded-For` and replacing whatever the visitor sent. Otherwise a visitor picks the IP the sign-in protection counts.
> - **A Nitro proxy for the auth routes must answer 404 outside development**, as the starter's development proxy (`server/api/iam/[...path].ts`) does. Deployed, it sends every request through it without the visitor's IP.
>
> The module's own SSR requests stay out of Better Auth's limiter: `validateSession()` sends nothing on the server, a 401 that `useLtAuth().fetchWithAuth()` gets during SSR goes back to you without the JWT retry (since 4.0.12; before, it asked `<basePath>/token` from the server), and `fetchFeatures()` asks `<basePath>/features`, which nest-server serves itself. nest-server's own limiter (`betterAuth.rateLimit`, in the starter `IAM_RATE_LIMIT_MAX`) skips `/features` by default from 12.15.4 on (11.46.14 on 11.x). Before that, or with a `skipEndpoints` list of your own (it replaces the defaults), it counts that request under the app server's address, once per render that awaits `fetchFeatures()`; add `/features` to the list. A 429 there only costs the server render its feature flags, and the browser then fetches them itself.

### Deployment Scenarios

**Local development** — Frontend and backend on different ports, proxy ensures same-origin cookies:
```bash
NUXT_PUBLIC_API_URL=http://localhost:3000
NUXT_PUBLIC_API_PROXY=true
```

**Production (simple)** — Backend reachable via public URL from both SSR and client:
```bash
NUXT_PUBLIC_API_URL=https://api.example.com
```

**Production (internal network)** — SSR uses fast internal route, client uses public URL:
```bash
NUXT_PUBLIC_API_URL=https://api.example.com
NUXT_API_URL=http://api-internal:3000
```

**Legacy (nuxt.config.ts only)** — Works but env vars are preferred for runtime flexibility:
```typescript
// nuxt.config.ts
ltExtensions: {
  auth: {
    baseURL: 'https://api.example.com',
  },
}
```

## Configuration

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@lenne.tech/nuxt-extensions'],

  ltExtensions: {
    // Auth configuration
    auth: {
      enabled: true,                // Only gates the 401 interceptor below; useLtAuth() etc. stay available
      baseURL: '',                  // API base URL (empty = use env vars)
      basePath: '/iam',             // Better-Auth endpoint prefix
      loginPath: '/auth/login',     // Login redirect path
      twoFactorRedirectPath: '/auth/2fa',  // 2FA redirect path

      // Plugin options
      enableAdmin: false,           // Admin client plugin (off: nest-server serves no admin routes)
      enableTwoFactor: true,        // 2FA plugin
      enablePasskey: true,          // Passkey/WebAuthn plugin

      // Interceptor options
      interceptor: {
        enabled: true,              // 401 auto-handler
        publicPaths: ['/auth/login', '/auth/register'],
      },

      // System setup (first admin user creation)
      systemSetup: {
        enabled: false,             // Enable setup flow
        setupPath: '/auth/setup',   // Setup page path
      },
    },

    // Error translation configuration
    errorTranslation: {
      enabled: true,                // Translate backend error codes
      defaultLocale: 'de',          // Fallback locale
    },

    // TUS upload configuration
    tus: {
      defaultEndpoint: '/tus',            // nest-server's TUS path (the module default)
      defaultChunkSize: 5 * 1024 * 1024,  // 5MB
      resolveAgainstApi: true,            // relative endpoint = path on the API, like auth/AI requests
    },

    // i18n configuration (optional)
    i18n: {
      autoMerge: true,              // Auto-merge locales with @nuxtjs/i18n
    },

    // AI module configuration
    ai: {
      enabled: true,                // Enable AI composables / auto-imports
      basePath: '/ai',              // Must match the nest-server AI controller
    },

    // Compression of server-rendered pages (see "Compression" below)
    htmlCompression: {
      enabled: true,
      excludePaths: [],             // More areas never compressed, on top of /app, /admin, /auth
    },

    // Image widths the API offers (nest-server `file.imageVariants.widths`; must match)
    imageVariants: {
      widths: [160, 320, 640, 960, 1280, 1920],
    },

    // security.txt at /.well-known/security.txt (see "security.txt" below)
    securityTxt: {
      enabled: false,               // Opt-in
      contact: 'mailto:security@lenne.tech',
    },

    // Offline sync (opt-in, see "Offline Sync" below)
    sync: {
      enabled: false,               // Enable useLtOfflineSync() and the sign-out cleanup
      basePath: '/sync',            // Must match the nest-server sync module
    },

    // Tenant context for nest-server multi-tenancy (opt-in, see "Tenant Context" below)
    tenant: false,                  // true, or { headerName, cookieName, mineEndpoint, roleHierarchy }
  },
});
```

## Form Label Repair

Restores `<label for>` associations that hydration breaks. Active by default.

### The problem

Nuxt UI's `FormField` derives the label's `for` and the control's `id` from a single
`useId()` call, so they cannot disagree — unless `useId()` itself returns different values on
server and client, which happens when the two walk a different number of async boundaries.

Measured against `@nuxt/ui` 4.11.x:

| | label `for` | control `id` |
|---|---|---|
| SSR payload | `v-0-4-2` | `v-0-4-2` |
| after hydration | `v-0-4-2` | `v-0-1-2` |

Vue 3.5.39 did not cause this, it exposed it
([vuejs/core#9083](https://github.com/vuejs/core/pull/9083) force-patches an element's
dynamic props on hydration). The control's `id` is such a prop; the label's `for`, passed
through reka-ui's `Label` component, is not — so only the label keeps the stale value.

### What it costs when it breaks

The control loses its programmatic label. Without a placeholder it has no accessible name at
all and a screen reader announces "edit text, blank"; **with** a placeholder that becomes the
name instead, so the visible label is no longer part of it and speech input stops working.
Clicking the label focuses nothing either — which on a checkbox or radio is the primary hit
target, not a convenience. Tests using `getByRole('textbox', { name })` stop finding fields.

### What the repair does

After mount, and for a bounded window afterwards, three associations are repaired inside each
Nuxt UI field whose label no longer resolves:

| Association | Repaired how | Why it needs its own path |
|---|---|---|
| `<label for>` → control | re-pointed at the field's control | `for` carries **both** the accessible name and click-to-focus |
| `aria-labelledby` on a group | caption id minted, group pointed at it | A radio group's id sits on a `<div role="radiogroup">`, and `for` only resolves against labelable elements — there it is inert however carefully it is chosen |
| `aria-describedby` → error / help | dangling tokens re-pointed, token-wise | The error container's id **is** force-patched on hydration; the reference to it is not. So the message is visible and never announced (WCAG 3.3.1 / 3.3.3) |

**It refuses to guess.** A repair that fires where it should not is worse than the defect: a
dangling label is inert and visible, a mis-pointed one is confidently wrong and silent, and on a
radio or checkbox a click on the caption would change a value the user never chose. So the `for`
repair only fires when the field contains exactly **one** eligible control. Skipped deliberately:

| Case | Why |
|------|-----|
| Radio / checkbox groups | One field root, many controls — binding every caption to one item would submit a value nobody picked. Named via `aria-labelledby` instead |
| Reka's submit proxy (`[data-hidden]` with no `id`) | Not the user's control. The missing id is what identifies it — Nuxt UI's `UFileUpload` renders the *real* file input the same way, but stamps the field id on it |
| Anything `aria-hidden`, `hidden`, `type="hidden"` or `display:none` | Outside the accessibility tree, so a label pointing there would carry no name — the repair would report success and change nothing |
| A control that already has a working label | Multiple `<label>`s **concatenate** into one accessible name, so a second one produces a name matching no visible text |
| An id that is not unique in the document | `for` resolves through `getElementById`, which returns the *first* match — the label's click would go to the other element |
| Labels your application wrote | Only Nuxt UI's own field labels (`data-slot="label"`) are touched |

**`disabled` and `readonly` fields ARE repaired.** They are rendered, stay in the accessibility
tree and are announced, so WCAG 1.3.1 / 4.1.2 apply unchanged — and WCAG's only carve-out for
inactive components is contrast (1.4.3 / 1.4.11); there is no naming exemption. For a disabled
field the repair restores the **name only**, since a disabled control prevents click dispatch and
is not focusable. On a read-only form that is the whole value: it is a page people read rather
than operate. Excluding `disabled` was tried in 1.13.0 and reproduced the very defect this plugin
repairs on every read-only form.

**This is a repair, not a cure.** The real fix is for the id not to diverge; this exists because
the divergence sits in the framework stack rather than in any one application.

### Opting out

```ts
export default defineNuxtConfig({
  ltExtensions: {
    formLabelAssociation: {
      enabled: false,
      // Or keep it on and tune the two knobs:
      // maxRepairMs: 3000,        // window for deferred subtrees; clamped to [0, 30000]
      // observeDeferred: false,   // drop the MutationObserver for hydrate-on-visible content
    },
  },
});
```

Two real reasons to turn it off: your application assigns `for` itself and depends on those exact
values, or your tests assert on literal `for` / `id` strings rather than on the accessible name.
Fix the second reason instead — assert on the accessible name, which is what a user perceives.

### Debugging it in a consuming project

- **A `for`, `aria-labelledby` or `aria-describedby` that changes after mount is this plugin.**
  In development it logs once per page, naming the fields it repaired.
- Repaired labels carry `data-lt-label-repaired`, so an E2E suite can assert the repair count is
  zero once the upstream divergence is fixed — and delete the plugin at that point.

## Pre-Hydration Input Preservation

Text typed before a page has hydrated is kept instead of being silently thrown away.

### The problem

Until Vue hydrates a server-rendered `<input>`, the element carries **no framework listener**.
Text typed in that window is written to the DOM node, the `input` event reaches nothing, and
`v-model`'s mounted hook then writes the model value back over it. The entry is **erased, not
delayed** — no error, no toast, nothing persisted.

It is load-dependent, so it hides in development and shows up on a cold cache, a slow device
or a throttled CPU — most often on the login screen, where people type on sight.

### What Vue already does, and where it stops

Vue fixed this in **3.5.41** ([vuejs/core#14411](https://github.com/vuejs/core/pull/14411)):
on hydration it compares the field's live value against what the server rendered and, when
they differ, adopts the typed value into the model instead of overwriting the node.

That adoption is gated on `type="text"` and `textarea`. **Every other type still loses the
entry** — and those are exactly the fields a sign-in form uses:

| Input type | Typed before hydration |
|------------|------------------------|
| `text`, `textarea` | kept by Vue itself |
| `email`, `password`, `tel`, `url`, `search`, `number` | **erased** |

Widening the gate is tracked upstream as
[vuejs/core#15210](https://github.com/vuejs/core/issues/15210) — open, labelled
`p2-edge-case`, no milestone.

### What this module adds

A small client plugin that closes the remaining gap. Just before hydration it reads what is
in each field; just after, it writes back anything that was overwritten and dispatches a
synthetic `input` event so `v-model` adopts it.

A field counts as edited when its value differs from `defaultValue` — the same test Vue uses,
so values the server pre-filled are never mistaken for user input. A browser autofill that
lands before hydration is recovered the same way.

Fields stay ordinary editable fields throughout. Nothing is made `readonly`, so autofill,
screen-reader semantics and the mobile on-screen keyboard are untouched, and the user never
faces a field that looks usable and silently refuses.

**This is a stopgap.** When Vue covers the remaining types, delete it —
`test/pre-hydration-input.test.ts` pins the current gate and will fail on the types Vue takes
over, which is the signal.

### Opting out

```ts
export default defineNuxtConfig({
  ltExtensions: {
    preHydrationInput: {
      enabled: false,
      // or keep it on and only change how long deferred subtrees are waited for:
      // maxRestoreMs: 3000,
    },
  },
});
```

## security.txt (RFC 9116)

A `security.txt` tells security researchers where to report a vulnerability. The module can serve
one at `/.well-known/security.txt`. It is **off by default**: only turn it on where somebody
actually reads the contact address. A published address that nobody answers is worse than none.

```ts
export default defineNuxtConfig({
  ltExtensions: {
    securityTxt: {
      enabled: true,
      // All optional:
      contact: 'mailto:security@lenne.tech',   // default; string or array, mailto:/https:/tel:
      hosts: ['example.com', 'www.example.com'], // hostnames served without a redirect
      preferredLanguages: ['de', 'en'],          // default
      validDays: 180,                            // default; clamped to 365
      policy: '/security-policy',                // a path is resolved against the site URL
    },
  },
});
```

Response for `https://example.com`:

```text
Contact: mailto:security@lenne.tech
Expires: 2027-04-26T00:00:00.000Z
Preferred-Languages: de, en
Canonical: https://example.com/.well-known/security.txt
```

**For a customer project, decide where reports go.** The default sends them to lenne.Tech. If the
customer wants reports themselves, set their address.

How it behaves:

- **`Expires` never runs out.** The file is built per request: "now + `validDays`", cut to
  midnight UTC. A file written once at deploy time would expire on its own, and scanners such as
  the BSI's drop an expired file without telling anyone.
- **`Canonical`** names `runtimeConfig.public.siteUrl` (`NUXT_PUBLIC_SITE_URL`; the module declares
  the key while the option is on). If the site answers under more than one hostname without a redirect (apex
  and `www`), list them in `hosts`. A request for one of them adds a second `Canonical` line,
  because RFC 9116 expects the URL a file was fetched from to be listed. The host comes from a
  request header, so only hosts on that list ever reach the file.
- **GET and HEAD** both answer `200` with `text/plain; charset=utf-8` and `cache-control: no-store`.
- **Overridable per stage at runtime**, without a rebuild:
  `NUXT_LT_EXTENSIONS_SECURITY_TXT_CONTACT`, `…_HOSTS` (`"example.com,www.example.com"`),
  `…_PREFERRED_LANGUAGES`, `…_VALID_DAYS`, `…_POLICY`. Only `enabled` is fixed at build time.
- **A contact must be a URI.** `mailto:`, `https://` or `tel:`; a bare `security@example.com` counts
  as no contact. Without a usable contact, including a blanked one, the route answers `404`, because
  a file without `Contact` is invalid.
- **Never prerendered.** The route is excluded from prerendering, so `Expires` is not frozen at
  build time. A fully static site (`nuxt generate`) has no server to answer it at all. The module
  warns about that at build time.

## Compression

Neither Nuxt nor many reverse proxies compress by default. In a production build that runs its own
Node server (Nitro presets `node-server`, `node-cluster`, `node-listener`) the module therefore:

- sets **`nitro.compressPublicAssets`** to Brotli and gzip, for the built JS and CSS. A value of your
  own, `false` included, wins.
- compresses the **HTML of public pages** per request, with the encoding the browser accepts. A page
  from the `swr` / `isr` cache is compressed too. Error pages are not.

Other presets (static, serverless, edge) and development are left alone.

**Only pages without a secret are compressed.** The size of a compressed answer can reveal its
content (BREACH). These always go out uncompressed:

- everything below `/app`, `/admin` and `/auth`, also behind a language prefix (`/de/auth/login`)
- a request with a session, token or CSRF cookie, or with an `Authorization` header (a stage behind
  Basic Auth therefore shows no compression)
- an address whose query carries a token, a secret or a code (`?token=…`)

**Add what the module cannot know:** a page elsewhere that shows personal data or carries a token in
its path belongs in `excludePaths`.

```ts
export default defineNuxtConfig({
  ltExtensions: {
    htmlCompression: { excludePaths: ['/account', '/invite'] },
  },
});
```

`NUXT_LT_EXTENSIONS_HTML_COMPRESSION_ENABLED=false` switches it off for a stage without a rebuild. A
response with `Cache-Control: no-transform` or a `Content-Encoding` of its own is not touched, so a
project that already compresses its pages keeps doing so.

## Usage

### Authentication

```vue
<script setup>
// Auth composable (auto-imported)
const {
  user,
  isAuthenticated,
  isAdmin,
  isLoading,
  signIn,
  signOut,
  authenticateWithPasskey,
  registerPasskey,
  twoFactor,
  changePassword,
  requestPasswordReset,
  resetPassword,
} = useLtAuth();

// Login with email/password. For an account with 2FA, nest-server answers
// `{ requiresTwoFactor: true }` (Better-Auth's own `twoFactorRedirect` makes the two-factor
// client plugin navigate to `auth.twoFactorRedirectPath` by itself; nest-server does not send it).
async function handleLogin(email: string, password: string) {
  const { data } = (await signIn.email({ email, password })) as {
    data?: { requiresTwoFactor?: boolean; twoFactorRedirect?: boolean } | null;
  };
  if (data?.requiresTwoFactor || data?.twoFactorRedirect) {
    await navigateTo('/auth/2fa');
  }
}

// On the 2FA page: finishes the sign-in (user, cookie session, JWT from /iam/token)
async function handleTotp(code: string) {
  const { error } = (await twoFactor.verifyTotp({ code })) as { error?: { message?: string } | null };
  if (!error) {
    navigateTo('/dashboard');
  }
}

// Passkey login
async function handlePasskeyLogin() {
  const result = await authenticateWithPasskey();
  if (result.success) {
    navigateTo('/dashboard');
  }
}
</script>

<template>
  <div v-if="isAuthenticated">
    Welcome, {{ user?.name }}!
    <button @click="signOut()">Logout</button>
  </div>
</template>
```

#### Two-factor sign-in, and what `lt-jwt-token` may hold

Finish a sign-in that stopped at the second factor with `useLtAuth().twoFactor.verifyTotp()`,
`verifyOtp()` (the code by e-mail, below) or `verifyBackupCode()`. They put the user into the auth state on the cookie session and fetch the
JWT from `/iam/token`. When the answer already carries a JWT, they take it as it is, with no
`/iam/token` request. nest-server sends one where the body may carry a token (`cookies: false`,
or `exposeTokenInBody`): the JWT of the session that is valid after the answer.

- **Never store the `token` of a 2FA or passkey answer yourself.** Better-Auth answers
  `verify-totp`, `verify-otp` and `verify-backup-code` with `{ token, user }`, and `passkey/verify-authentication`
  with `{ session, user }`. That token is its session token, the value the API keeps in the
  httpOnly cookie. Stored as the "JWT", it lands in the readable `lt-jwt-token` cookie, where any
  script on the page can take it for the session's whole lifetime. A JWT in the answer is stored
  by the client itself (below).
- **`lt-jwt-token` holds a JWT or nothing.** `jwtToken`, `setLtJwtToken()` and the sign-in
  methods refuse anything else; `isLtJwtShaped()` (from `/lib`) is the test, the same as
  nest-server's `isJwtShaped`.
- **A value found there that is not a JWT is deleted** on the next start or read, along with the
  JWT mode it came with. The httpOnly session cookie keeps the user signed in.
- **`setUser(user, 'jwt')` without a stored JWT signs in on the cookie session** and fetches the
  JWT. A hand-written 2FA page that stored the body token therefore still works, without the
  leak; move it to the helpers anyway.
- **`setUser(user)` without a mode keeps the auth mode when it updates the signed-in user**
  (same `id`), as `setUser({ ...user.value, twoFactorEnabled: true })` after turning 2FA on does.
  Any other user starts on the cookie session (since 4.0.5; before, every call without a mode
  meant cookie mode, and a settings page in JWT mode stopped sending its JWT).
- **`validateSession()` keeps the auth mode of the signed-in user** (since 4.0.6). After a page
  load in JWT mode the stored JWT goes out with the first request, while a new one is fetched from
  `/iam/token` in the background. Up to 4.0.5 every page load switched to cookie mode until
  `/iam/token` answered, and requests in that window went out without the JWT. Another user, or
  JWT mode with no JWT stored, starts on the cookie session.
- **`validateSession()` signs out a user the API no longer has a session for** (since 4.0.6).
  When `get-session` answers without a session while `lt-auth-state` still holds a user (the
  session expired or was deleted on the server), it calls `clearUser()` and returns `false`, after
  a second, direct `get-session` confirmed it. Up to 4.0.5 it returned `true` for the cached user:
  the page showed the user as signed in while every protected request failed, until one of them
  answered 401. JWT mode with a stored JWT keeps the user, and so does an answer that is not a
  verdict (a timeout, a network error, a 5xx). Unsent offline-sync changes stay, as after any
  expired session.
  The visitor can still be on a protected page then: the next request that answers 401 takes them
  to the login page, as it did for the cached user (since 4.0.7; in 4.0.6 that 401 was ignored,
  because nobody was signed in any more).
- **Nothing started before a sign-out writes after it** (since 4.0.9). A `get-session` answer
  that `validateSession()` was waiting for when the user signed out, or a JWT that was still on its
  way from `/iam/token`, is dropped. Up to 4.0.8 the late answer put the user back into
  `lt-auth-state`: the page showed them signed in again, and a guest guard sent the login page on
  to the app. A sign-in after the sign-out is not affected.
- **`signUp.email()` signs nobody in when the API requires email verification** (since 4.0.10).
  nest-server answers such a sign-up with `emailVerificationRequired: true`, the user and no
  session; the composable returns that answer and stores nothing. Up to 4.0.9 it wrote the user
  into `lt-auth-state` for a session the API had already revoked and asked `/iam/token`, which
  answered 401. Read the flag to send the user to the verification notice.
- **`useLtAuthClient().twoFactor.verifyTotp()`, `verifyOtp()`, `verifyBackupCode()`, `enable()`, `disable()`
  and `changePassword()` return no session token.** A JWT in the answer stays, and the client
  stores it in `lt-jwt-token` (since 4.0.5); the auth mode is left as it is. From nest-server
  12.11.0 on, every JWT is bound to its session. Turning 2FA on or off, or changing the password
  with `revokeOtherSessions`, replaces that session, and the API refuses the JWT stored before. A
  settings page that does this through the client keeps working in JWT mode. Turning 2FA off
  needs nest-server 12.11.1 for that: 12.11.0 answers `two-factor/disable` without the new JWT.
  With `throw: true` the client reads no answer and stores nothing.
- **`authenticateWithPasskey()` returns no `session`.**

#### Two-factor codes by e-mail (nest-server 12.20.1)

An API with `betterAuth.twoFactor.otp` mails a sign-in code as the second factor, next to (or,
with `totp: false`, instead of) the authenticator app. It is off unless the API switches it on;
with it off, nothing here changes, and the authenticator app works as before.

```typescript
const { signIn, twoFactor, twoFactorMethods } = useLtAuth();

// Settings page: turn it on. The API turns 2FA on at once and answers `{ method: 'otp' }`
// (nest-server 12.20.1 adds `backupCodes`); the signed-in user is then stored with `twoFactorEnabled: true`.
await twoFactor.enable({ method: 'otp', password });

// Login page: a sign-in that waits for the second factor names the methods this user can use.
await signIn.email({ email, password }); // → twoFactorMethods.value: ['otp'], ['totp'] or both

// 2FA page: offer the e-mail code only when it is listed.
const offersMailCode = computed(() => twoFactorMethods.value.includes('otp'));
async function mailCode() {
  await twoFactor.sendOtp();
}
async function submitMailCode(code: string) {
  // Finishes the sign-in, as verifyTotp does; `trustDevice: true` skips the factor on this device for 30 days
  const { error } = (await twoFactor.verifyOtp({ code })) as { error?: { code?: string } | null };
  if (!error) {
    await navigateTo('/dashboard');
  }
}
```

- **Offer the e-mail code only while `twoFactorMethods` contains `'otp'`.** A user who set up an
  authenticator app is named `totp` alone, and `sendOtp()` answers `{ status: true }` without
  mailing anything (unless the API sets `otp.offerToTotpUsers`). The mailbox also receives the
  password reset, so the API keeps those users on the app.
- **`twoFactorMethods` is shared state of the tab.** `signIn.email()` sets it; a finished sign-in
  (second factor, passkey, social), a sign-in that did not wait or failed, a sign-up and
  `signOut()` empty it. A reload of the 2FA page empties it too.
  An API before 12.20.1 names no methods and gets `['totp']`. Backup codes are never listed.
- **Backup codes for the e-mail code come from the API.** Better-Auth (1.7) keeps them with the
  record the authenticator app writes, and on its own `enable({ method: 'otp' })` writes none.
  nest-server 12.20.1 writes it and answers `{ method: 'otp', backupCodes }`: show the
  backup-code dialog when the answer carries them. A user who already has the record (the app set
  up, or the code turned on before) gets `{ method: 'otp' }` and keeps the codes they have. An
  account that turned the e-mail code on before 12.20.1 has no codes. Until its next `sendOtp()`
  creates the record, `verifyBackupCode()` answers `BACKUP_CODES_NOT_ENABLED` and
  `generateBackupCodes()` `TWO_FACTOR_NOT_ENABLED`; after that, `verifyBackupCode()` answers
  `INVALID_BACKUP_CODE` until `generateBackupCodes()` has created codes.
- **`features.value.twoFactorMethods`** (from `/iam/features`) lists what the API offers at all,
  not what a given user can use.
- **Limits are the API's:** five tries per code by default (`otp.allowedAttempts`), then
  `TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE`, which for the e-mail code means "send a new code", not
  "sign in again". Ten failed second factors in a row lock the account for 15 minutes (nest-server
  12.20.1 for the e-mail code too; `twoFactor.accountLockout`): `verifyOtp()` then answers 429
  `ACCOUNT_TEMPORARILY_LOCKED`, and `sendOtp()` mails nothing while still answering
  `{ status: true }`. Better-Auth also answers `INVALID_CODE` and `OTP_HAS_EXPIRED`; map all of
  them to your own texts.

#### Sign-in through a social provider

`useLtAuth().signIn.social()` (since 4.0.3; `useLtAuthClient().signIn.social()` is the same call
without the auth state) signs in through a provider the API configured, for example Microsoft
Entra ID for single sign-on (`betterAuth.socialProviders` in nest-server). `GET /iam/features`
lists the enabled providers as `socialProviders`; `useLtAuth().features` holds that answer, so a
login page can show one button per entry.

The same answer also reports `emailAndPassword` (nest-server 12.11.0 or later). When it is `false`,
the API offers no sign-in with email and password: hide that form, the "forgot password" link and
registration. An older API does not send the field, so treat a missing value as `true`.

Both shapes go to `POST <basePath>/sign-in/social`:

- **Redirect, the usual one.** The answer is the provider's authorization URL, and Better Auth's
  client navigates there: the page is left, and nothing is stored yet. The provider sends the
  browser to the API, which sets the session cookie and redirects to `callbackURL`. The user
  arrives through `validateSession()` on the page behind it.
- **ID token**, for an app inside a host that already knows the user (Microsoft Teams, a native
  shell). With `idToken` the API answers `{ user }` at once, without navigation. `useLtAuth()` signs
  the user in on the cookie session and fetches the JWT from `/iam/token`, as after 2FA. The
  session token Better Auth puts into that answer is removed, as in the 2FA answers. This covers
  the default `{ data, error }` answer only: with `throw: true` (as `options` or in `fetchOptions`)
  the body comes back unchanged, token included, and an `onSuccess` hook sees the answer before the
  token is removed. **nest-server 12.11.0 and later refuse this shape** with
  `ID_TOKEN_NOT_SUPPORTED` unless the provider sets `disableIdTokenSignIn: false`. The redirect
  shape is not affected.

```vue
<script setup lang="ts">
const { features, signIn } = useLtAuth();
const config = useRuntimeConfig();

const providers = computed(() => (Array.isArray(features.value.socialProviders) ? features.value.socialProviders : []));

// Interactive: the provider shows its account picker.
async function signInWith(provider: string) {
  await signIn.social({
    additionalParams: { prompt: 'select_account' },
    callbackURL: new URL('/auth/callback', config.public.siteUrl).toString(),
    errorCallbackURL: new URL('/auth/login', config.public.siteUrl).toString(),
    provider,
  });
}
</script>
```

```vue
<!-- pages/auth/callback.vue: the session cookie is set, the user is not loaded yet -->
<script setup lang="ts">
const { validateSession } = useLtAuth();

onMounted(async () => {
  const signedIn = await validateSession();
  await navigateTo(signedIn ? '/app' : '/auth/login', { replace: true });
});
</script>
```

- **A silent attempt is `additionalParams: { prompt: 'none' }`.** The provider answers without
  showing anything: with the session when the user has one there, otherwise through
  `errorCallbackURL` with `?error=login_required` (or `interaction_required`). That way back is the
  only one, so the page behind it must not start the attempt again: remember it per tab, and do
  not try silently after an explicit sign-out, or the user is signed in again at once.
  nuxt-base-starter does both on its login page.
- **`?error=` on `errorCallbackURL` is a code from the provider or from Better Auth**
  (`access_denied`, `signup_disabled`, …). Map it to your own text. Never render `error_description`
  or anything else from the query: anybody can put text there and send the link around.
- **`callbackURL` and `errorCallbackURL` must be absolute URLs of a trusted origin, and never come
  from user input.** Better Auth resolves a relative value against the API origin, like
  `redirectTo` (see "Password Change and Reset"), and checks the result against `trustedOrigins`,
  which is all that stands between a value from `route.query` and a redirect to another site. Build
  both from your own origin and a fixed path; a deep link the user should land on afterwards goes
  into their query only after it was validated (nuxt-base-starter: `safeRedirectTarget()`).
- `additionalParams` applies to this request only, `loginHint` suggests an account, and
  `disableRedirect: true` answers the URL without navigating. `LtSocialSignInParams` documents every
  field.

**An inline profile photo is not kept in the auth state.** Better Auth's Microsoft provider stores
the user's photo in `user.image` as a `data:` URL. In the `lt-auth-state` cookie a few KB of it push
the cookie past the browser's limit of 4096 bytes; the browser drops it without an error, and the
next page load reads as a logout. So `useLtAuth().user.value.image` is `undefined` for such a user,
while an `http(s)` URL or a path stays. Where you render an avatar, read the photo from the session
answer (`GET <basePath>/get-session`, e.g. `useLtAuthClient().getSession()`). An API that does not
need the photo sets `disableProfilePhoto: true` on the Microsoft provider.

#### Authenticated requests: `fetchWithAuth` and `ltAuthFetch`

`useLtAuth().fetchWithAuth` and `ltAuthFetch` (from `/lib`, also used by the Better-Auth client,
the AI composables and offline sync) run through one implementation.

- **JWT mode sends `Authorization: Bearer <jwt>`.** `ltAuthFetch` always sends the cookies as well,
  so nest-server (>= 11.13.1) falls back to the session cookie when the bearer fails.
  `fetchWithAuth` sends them in JWT mode only to passkey, 2FA and `/get-session`.
- **A 401 while signed in fetches a JWT once and retries the request once**, in the browser and
  only from an API that reports `jwt: true` (see the last point). In cookie mode that is the switch
  to JWT; in JWT mode it renews an expired JWT, which lives 15 minutes while the
  session lasts 7 days. Requests that fail in the same burst share one `GET <basePath>/token`. A
  401 that survives the fresh token reaches the caller unchanged, and so does a 401 in JWT mode from
  Better-Auth's own routes (sign-in, 2FA, passkey): there it is the flow's verdict, and a wrong
  password or code must not be sent twice.
- **The JWT comes from `auth.basePath`.** Without an argument, `ltAuthFetch`, `createLtAuthFetch()`
  and `attemptLtJwtSwitch()` read it from the module config; they used to fetch it from `/iam`
  whatever was configured. A path passed explicitly still wins.
- **A JWT only from an API that hands one out (since 4.1.0).** The lt stack signs in through the
  httpOnly session cookie; JWT mode is the API's opt-in (nest-server `betterAuth.jwt`, reported as
  `jwt: true` in `GET <basePath>/features`, nest-server 11.13.0 or later), for cross-site or
  native setups. Only then do a
  sign-in, a session check or a 401 request `/token`. A missing flag, a failed features request or
  none at all mean the cookie session, and a 401 reaches the caller unchanged. Nothing to configure
  in the app: the features request `useLtAuth()` makes on its first client-side call decides, a JWT
  request at app start waits for it, and a tab without one asks `/features` itself, once. A failed
  features request is not remembered: the next JWT request asks again. Features a
  page fetched during SSR (`await fetchFeatures()` in `import.meta.server`) count the same, from the
  payload. A sign-in answer that already carries a JWT (`cookies: false`) is stored as before.
- **`jwt: false` also ends a JWT mode stored before.** A visitor who signed in while the API still
  handed out JWTs loses `lt-jwt-token` on the next features answer and goes on on the session
  cookie, signed in as before. An unknown flag deletes nothing.
- **A broken `/token` is reported once.** When the API reports `jwt: true` but `/token` answers
  anything other than a JWT (a 5xx, a 404, an empty body, no connection), the console warns once;
  the app stays on the session cookie. 401 and 403 stay silent: the session is simply gone.

#### Server-side rendering: backend calls are anonymous

During SSR, `ltAuthFetch`, the AI composables and offline sync call the API **without** a session:
on the server `getLtAuthMode()` is `'cookie'`, `getLtJwtToken()` is `null` and `isLtAuthenticated()`
is `false`. The one exception is `useLtAuth().fetchWithAuth` (see the last point below). That is deliberate. The auth helpers are module singletons shared by every request a
Nitro process renders, so they may not carry one request's cookies. And the session cookie
(`iam.session_token`) belongs to the API host: nest-server sets it host-only unless
`crossSubDomainCookies` is configured, so the app server never receives it. `validateSession()` on
the server therefore relies on the `lt-auth-state` cookie only, which is a display cache, not proof
of a session.

For pages that show user data:

- **Load it in the browser.** `useAsyncData(key, fetcher, { server: false })` or `onMounted`, with a
  skeleton or loading state for the first paint. This is what nuxt-base-starter does.
  `useLazyAsyncData` alone is not enough: `lazy` only stops it from blocking navigation, the
  fetcher still runs during SSR, and its anonymous answer (a 401 or the public subset) goes into
  the payload, which the browser does not fetch again. Add `server: false` there too.
- **Render only public data on the server**, and never decide access there: an SSR guard that reads
  `lt-auth-state` decides what to render, the API decides what the user may see.
- If a page truly needs user data in the SSR HTML, that needs a server route of the app that
  forwards the request's own session to the API, set up per project together with a shared cookie
  domain. `ltAuthFetch` does not do it.
- **`useLtAuth().fetchWithAuth` during SSR is not anonymous.** It reads the request's cookies through
  `useCookie`, and in JWT mode (only with an API that reports `jwt: true`) it sends the request's `lt-jwt-token`
  as the bearer. It cannot renew that token on the server, so the call works until the JWT expires
  (15 minutes) and then answers 401. Do not use it for SSR-rendered user data, and never cache
  (`swr`, `isr`, a CDN) a route whose SSR output went through it: one user's data would be served to
  the next.

#### Admin detection (`role` vs `roles`)

`isAdmin` accepts **both** user shapes, so the same frontend works against either backend:

| Backend | User shape | `isAdmin` is `true` when |
|---------|------------|-------------------------|
| `@lenne.tech/nest-server` | `roles: ['admin']` — core Better-Auth additionalField (`type: 'string[]'`), no singular `role` | `roles` contains `'admin'` |
| Better-Auth admin plugin | `role: 'admin'` — single role | `role === 'admin'` |

```vue
<script setup>
const { isAdmin } = useLtAuth();
</script>

<template>
  <NuxtLink v-if="isAdmin" to="/admin">Admin</NuxtLink>
</template>
```

> **`isAdmin` is a UX gate, not an authorization boundary.** It reads the client-side `lt-auth-state` cookie cache, which is not httpOnly and therefore user-writable. Use it to decide what to *render*; always enforce admin rights server-side (`@Restricted(RoleEnum.ADMIN)` in nest-server).
>
> The `auth.enableAdmin` option toggles the Better-Auth **admin client plugin** (user-management calls such as `admin.listUsers()`). It does **not** control `isAdmin` — role detection works regardless of that flag.

For roles other than admin, use `hasRole(role)` / `hasAnyRole(...roles)`. They apply the exact same both-shapes union and `Array.isArray` guard as `isAdmin` (which is itself just `hasRole('admin')`), so you never need the unguarded `user.value?.roles?.includes(...)`:

```vue
<script setup>
const { hasRole, hasAnyRole } = useLtAuth();
</script>

<template>
  <button v-if="hasRole('editor')">Edit</button>
  <NuxtLink v-if="hasAnyRole('admin', 'editor')" to="/manage">Manage</NuxtLink>
</template>
```

### Password Change and Reset

All three methods hash the password with SHA256 before it leaves the browser, because
`@lenne.tech/nest-server` verifies that shape. **Use them rather than calling the endpoints
yourself** — a hand-rolled reset that skips the hashing stores a credential the login can never
match, and the user is locked out of the account they just set a password for. That is not
hypothetical; it is why these two methods were added in 1.16.0.

```vue
<script setup lang="ts">
const { changePassword, requestPasswordReset, resetPassword } = useLtAuth();
const config = useRuntimeConfig();

// Signed-in user changes their own password.
// `revokeOtherSessions` ends every OTHER session — set it after a suspected compromise.
await changePassword({ currentPassword, newPassword, revokeOtherSessions: true });

// Step 1: send the reset mail.
await requestPasswordReset({
  email,
  redirectTo: new URL('/auth/reset-password', config.public.siteUrl).toString(),
});

// Step 2: on the reset page, with the token from the query string.
await resetPassword({ newPassword, token: route.query.token as string });
</script>
```

**`redirectTo` must be an absolute URL.** Better Auth resolves it against the **API** origin, so
a relative value lands on the API host where the route does not exist — a 403
`INVALID_REDIRECT_URL`, no mail sent, and nothing visible in the browser. In an lt starter
project the auto-imported `appUrl()` helper builds one and throws rather than returning something
relative; that helper lives in the starter (`app/utils/app-origin.ts`), not in this package, so
outside a starter use `new URL(path, siteUrl).toString()` as above.

**Never build `redirectTo` from user input** (`route.query`, a referrer, a form field). The link
carries a live single-use reset token, so an attacker-chosen destination is account takeover
rather than a phishing redirect. The server's `trustedOrigins` allowlist is what stops it.

**Enforce a minimum password length in your own form.** better-auth checks `minPasswordLength`
against the value it receives, and because this library hashes first, that value is always a
64-character hex string — the check passes on every path. The form is the only place the rule can
live.

### First Admin Setup

With `auth.systemSetup.enabled`, a global middleware sends visitors to `setupPath` while the API
has no user yet, and `useSystemSetup()` creates the first admin.

Since `@lenne.tech/nest-server` 12.4.0 the anonymous `POST /system-setup/init` is open only in
`local`, `ci` and `e2e`. A deployed API refuses it with 403 (`LTNS_0053`) unless the deployment
releases it (`systemSetup.httpInit`), optionally behind a setup token. A deployment usually creates
its first admin from its configuration instead (`systemSetup.initialAdmin`).
`GET /system-setup/status` reports which applies, and the composable exposes it:

```vue
<script setup lang="ts">
const { httpInitEnabled, httpInitTokenRequired, initSetup } = useSystemSetup();
const { translateError } = useLtErrorTranslation();
const toast = useToast();

async function onSubmit(data: { email: string; name: string; password: string; token?: string }) {
  try {
    // `token` goes out as the X-System-Setup-Token header, unhashed; omit it when not required.
    await initSetup(data);
  } catch (error) {
    // Pass the error itself: the #LTNS_ code is in the response body, not in `error.message`.
    toast.add({ color: 'error', description: translateError(error), title: 'Setup failed' });
  }
}
</script>

<template>
  <!-- `false`: the deployment creates its first admin from its configuration — no form. -->
  <SetupNotice v-if="httpInitEnabled === false" />
  <SetupForm v-else :with-token="httpInitTokenRequired === true" @submit="onSubmit" />
</template>
```

- **Without the HTTP setup the middleware redirects nowhere.** A redirect would hold every visitor
  on a page whose only action fails. The setup page stays reachable, so it must show the notice
  itself.
- **An API before 12.4.0** reports neither field and accepts the HTTP setup, so `httpInitEnabled`
  reads `true` and `httpInitTokenRequired` `false` — the behaviour before this release.
- **After a 403 from `initSetup()`** the composable re-reads the status before rethrowing, so a page
  whose API was restarted with another configuration switches to the notice (`LTNS_0053`) or to the
  token field (`LTNS_0054`) without a reload.
- `null` means the status was not read yet, or reading it failed.

### Custom Better Auth Plugins

You can extend the auth client with additional [Better Auth plugins](https://www.better-auth.com/docs/plugins):

**Option 1: Plugin Registration (recommended)**

Create a Nuxt plugin to register plugins before the auth client is initialized:

```typescript
// plugins/auth-plugins.client.ts
import { registerLtAuthPlugins } from '@lenne.tech/nuxt-extensions/lib';
import { organizationClient, magicLinkClient } from 'better-auth/client/plugins';

export default defineNuxtPlugin(() => {
  registerLtAuthPlugins([
    organizationClient(),
    magicLinkClient(),
  ]);
});
```

> **Note:** In Vue components, `registerLtAuthPlugins` is auto-imported. In `.ts` files (like Nuxt plugins), import from `@lenne.tech/nuxt-extensions/lib`.

**Option 2: Direct Factory Usage**

For full control, create the auth client directly with your plugins:

```typescript
import { createLtAuthClient } from '@lenne.tech/nuxt-extensions/lib';
import { organizationClient } from 'better-auth/client/plugins';

const authClient = createLtAuthClient({
  plugins: [organizationClient()],
});

// Use authClient.organization.* methods
```

**Available Better Auth Plugins:**
- `organizationClient` - Organization/team management
- `magicLinkClient` - Passwordless email login
- `oneTapClient` - Google One Tap login
- `anonymousClient` - Anonymous/guest sessions
- See [Better Auth Plugins](https://www.better-auth.com/docs/plugins) for full list

### TUS File Upload

```vue
<script setup>
const {
  addFiles,
  uploads,
  totalProgress,
  isUploading,
  pauseUpload,
  resumeUpload,
  cancelUpload,
} = useLtTusUpload({
  endpoint: '/tus', // optional — defaults to ltExtensions.tus.defaultEndpoint
  onSuccess: (item) => console.log('Stored file:', item.fileId),
  onError: (item, error) => console.error('Failed:', error),
});

const { formatFileSize } = useLtFile();

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) {
    addFiles(Array.from(input.files));
  }
}
</script>

<template>
  <div>
    <input type="file" multiple @change="handleFileSelect" />

    <div v-for="upload in uploads" :key="upload.id">
      <span>{{ upload.file.name }}</span>
      <span>{{ formatFileSize(upload.progress.bytesUploaded) }} / {{ formatFileSize(upload.progress.bytesTotal) }}</span>
      <span>{{ upload.progress.percentage }}%</span>

      <button v-if="upload.status === 'uploading'" @click="pauseUpload(upload.id)">
        Pause
      </button>
      <button v-if="upload.status === 'paused'" @click="resumeUpload(upload.id)">
        Resume
      </button>
    </div>

    <div v-if="isUploading">
      Total Progress: {{ totalProgress.percentage }}%
    </div>
  </div>
</template>
```

**Where the upload goes.** A relative endpoint is a path on the API: it is resolved like the auth
requests — `NUXT_PUBLIC_API_URL` + path, or `/api` + path while the dev proxy is on
(`NUXT_PUBLIC_API_PROXY=true`). So `'/tus'` works in every environment without per-stage config. An
absolute URL is used as it is. If your project routes uploads through its own same-origin proxy
instead, set `ltExtensions.tus.resolveAgainstApi: false` and the relative endpoint stays on the app
origin.

**Changing it per stage.** The `tus` options are part of the public runtime config, so a deployed
stage can override them through the environment, without a rebuild:

```bash
# Send this stage's uploads to another host (absolute URLs are used as they are)
NUXT_PUBLIC_LT_EXTENSIONS_TUS_DEFAULT_ENDPOINT=https://uploads.example.com/tus
# Keep a relative endpoint on the app origin (own same-origin proxy)
NUXT_PUBLIC_LT_EXTENSIONS_TUS_RESOLVE_AGAINST_API=false
```

Keep the relative default where you can: `NUXT_PUBLIC_API_URL` already differs per stage, so `'/tus'`
follows it. Uploads are sent with credentials, so a host other than the API has to receive the
session cookie, or every upload answers 401.

**Which id to keep.** After a successful upload, `item.fileId` is the id of the stored file, read
from the `X-File-Id` response header (nest-server 11.42.13+). Use it for file links and references.
`item.url` is the TUS upload resource; its last segment is the upload id, not the file id. `fileId`
is undefined when the backend sends no such header (an older nest-server, or an `onUploadComplete()`
override that never calls `super.onUploadComplete(upload)`).

**File links.** `useLtFile().getFileUrl(id)`, `getDownloadUrl(id, filename?)` and `getFileInfo(id)`
follow the same rule: they are paths on the API, below the base derived from an endpoint ending in
`/upload`, otherwise `/files`. The two link helpers point at nest-server's `GET /files/id/<id>`
(since 11.8.0), which sends the file with the stored filename; nest-server has no rename
parameter, so `getDownloadUrl()` returns the same URL and ignores `filename`. `getFileInfo()` reads
`GET /files/info/<id>` (the starter's file controller). `tus.resolveAgainstApi: false` keeps them
on the app origin, and an absolute base is used as it is.
The two link helpers return the URL the browser uses, during SSR too: they never contain the
server-only `NUXT_API_URL`, and server and browser render the same `src`. Only the request
`getFileInfo()` makes on the server goes to the server-side API URL.

**Images in the size they are shown.** With `file.imageVariants` on the API (nest-server 12.24.1 or later,
off by default), `getImageUrl(id, width)` and `getImageSrcset(id, { maxWidth })` point at
smaller WebP versions of a stored image. The API project also needs the package `sharp`
(`pnpm add sharp`); without it the API logs an error and delivers the stored image:

```vue
<script setup lang="ts">
const { getImageSrcset, getImageUrl } = useLtFile();
</script>

<template>
  <img
    :src="getImageUrl(image.id, 960)"
    :srcset="getImageSrcset(image.id, { maxWidth: image.width })"
    sizes="(min-width: 1024px) 50vw, 100vw"
    :width="image.width"
    :height="image.height"
    alt=""
  />
</template>
```

- The API answers a width outside its list with 400. `getImageUrl()` therefore takes the next larger
  offered width. If the project changes `file.imageVariants.widths` on the API, set the same list as
  `ltExtensions.imageVariants.widths`.
- The stored image can come back for an offered width too: from an API without image variants, for a
  very tall image, or while the API is busy. Always set `width` and `height`, never rely on the
  width in the URL.
- `width` and `height` reserve the space, so the page does not jump while the image loads. Give the
  one large image at the top `fetchpriority="high"`, and everything below the fold `loading="lazy"`.
- On the API, set `file.downloadCaching` to `'revalidate'` for images; its default is `no-store`.

### Transition Components

```vue
<template>
  <!-- Fade transition -->
  <LtTransitionFade>
    <div v-if="show">Content with fade</div>
  </LtTransitionFade>

  <!-- Fade with scale -->
  <LtTransitionFadeScale :start-duration="200" :leave-duration="150">
    <div v-if="show">Content with fade and scale</div>
  </LtTransitionFadeScale>

  <!-- Slide from right -->
  <LtTransitionSlide>
    <div v-if="show">Content slides from right</div>
  </LtTransitionSlide>

  <!-- Slide from bottom -->
  <LtTransitionSlideBottom>
    <div v-if="show">Content slides from bottom</div>
  </LtTransitionSlideBottom>

  <!-- Slide from left -->
  <LtTransitionSlideRevert>
    <div v-if="show">Content slides from left</div>
  </LtTransitionSlideRevert>
</template>
```

The components style themselves with Tailwind 4 utilities. Tailwind only generates the classes it
finds in your sources, and a package in `node_modules` is not among them, so in npm mode add the
package's runtime to the stylesheet that imports Tailwind:

```css
/* app/assets/css/tailwind.css */
@import 'tailwindcss';
@import '@nuxt/ui';
@source '../../../node_modules/@lenne.tech/nuxt-extensions/dist/runtime';
```

The path is relative to that stylesheet. A vendored core (`app/core`) is scanned with the app
anyway, and Tailwind ignores a `@source` path that does not exist, so the line can stay after a
switch to vendor mode. Without it, a transition whose classes the app does not use elsewhere runs
without its duration or easing.

### Lists and Tables

`<LtDataTable>` is Nuxt UI's `UTable` plus what every list needs: search, sort, paging, a selection and
separate states for loading, no data, no results and errors. It needs Nuxt UI 4.13 or newer and the
`@source` line from "Transition Components". An app that does not use it downloads none of it.

All rows are in the browser:

```vue
<LtDataTable :columns="columns" :data="users" />
```

The API searches, sorts and pages:

```vue
<script setup lang="ts">
const list = useLtList<Member>({
  // { limit, offset, search, sort: 'lastName:asc' }; the second argument names the API's sort fields
  fetch: (query, { signal }) => loadMembers({ query: toLtListParams(query, { name: 'lastName' }), signal }),
  sort: { column: 'name', direction: 'asc' },
});
const columns: TableColumn<Member>[] = [
  { accessorKey: 'name', enableSorting: true, header: 'Name' },
  { accessorKey: 'score', enableSorting: true, header: 'Score', sortDescFirst: true },
  { id: 'actions' },
];
</script>

<template>
  <LtDataTable caption="Members" :columns="columns" :list="list" :row-to="(row) => `/members/${row.id}`" selectable>
    <template #actions-cell="{ row }"><MemberMenu :member="row.original" /></template>
    <template #selection="{ rows, clear }"><UButton label="Delete" @click="remove(rows).then(clear)" /></template>
  </LtDataTable>
</template>
```

`fetch` answers with `{ items, totalCount }`, as nest-server's `findAndCount` does. It runs in the browser
after the page is mounted; the server renders the loading state. After a change, call `list.refresh()`.

A page that loads its rows itself passes what it has:

```ts
const { data, error, refresh } = await useAsyncData('members', () => loadAllMembers());
const list = useLtList<Member>({ data, error, refresh });
```

- **Every row needs a key**: `id`, or the property or function in `rowKey`. Without one the list throws,
  because a selection by position hits other rows after a reload.
- **Sortable is what says `enableSorting: true`.** With `fetch`, only for columns the API can sort: the
  browser has one page and would sort just that.
- **A row is clickable** with `row-to` (the first column becomes a link) or `@row-click`. `row-to` takes a
  path of the app and ignores any other address, because a stored `javascript:` link would run in the
  session of whoever clicks it. An own `#<column>-cell` slot for the first column has to render the link itself.
- **The selection holds visible rows only.** `selectionScope: 'all'` in `useLtList()` keeps it while paging;
  a search still drops what it hides.
- Column ids follow `UTable`: `accessorKey: 'profile.city'` has the id `profile_city`, also in `searchKeys`
  and slot names.
- Own layout, such as cards: use `useLtList()` alone. It has `rows`, `search`, `sort`, `page`, `state` and
  the selection, and no markup.

| `<LtDataTable>` | |
|---|---|
| Props | `columns`, `list` or `data` (with `rowKey`, `pageSize`, `loading`, `searchKeys`), `caption`, `labels`, `maxHeight` (the rows scroll, the header stays; `100%` fills the parent), `pageSizes`, `rowTo`, `searchable`, `selectable` |
| Slots | `#<column>-cell`, `-header`, `-footer`, `#toolbar`, `#selection`, `#empty`, `#no-results`, `#error`, `#loading` |

Defaults for the whole project go into `app.config.ts`. Texts are German or English through i18n; without
i18n they are German unless set here:

```ts
export default defineAppConfig({
  ltList: { emptyCell: '–', labels: { search: 'Search' }, pageSize: 50 },
  ltConfirm: { labels: { cancel: 'Cancel', confirm: 'Confirm' } },
});
```

If the project uses Nuxt UI's `experimental.componentDetection`, name the components the table and the
dialog use, because Nuxt UI looks for them in the project's own files only:
`componentDetection: ['Button', 'Checkbox', 'Input', 'Link', 'Modal', 'Pagination', 'Select', 'Table']`.

### Confirm Dialog

```ts
const confirm = useLtConfirm(); // in setup

async function remove(user: User) {
  if (await confirm({ color: 'error', confirmLabel: 'Delete', title: `Delete ${user.name}?` })) {
    await deleteUser(user.id);
  }
}
```

Only the confirming button answers `true`; Escape, a click beside the dialog and leaving the page answer
`false`. With `color: 'error'` the focus starts on "Cancel". `requireText` makes the user type a text first.
The app needs Nuxt UI's `<UApp>`, which shows the dialog.

### Unsaved Changes

```ts
const form = reactive({ name: '' });
const { markSaved } = useLtUnsavedChanges({ save, state: form });

async function load() {
  Object.assign(form, await getUser());
  markSaved(); // what was loaded is not a change
}
async function save() {
  const sent = { ...form }; // a deep copy for nested fields. What is typed while the request runs is not saved yet
  await updateUser(sent); // throws when it fails: the page stays open
  markSaved(sent);
}
```

Leaving the page with changes asks first: stay, discard, or save and leave. The same goes for the back
button, another record on the same page, and closing or reloading the tab, where the browser shows its own
text. Without `save` the dialog offers only stay and discard.

- **The page stays open when saving fails**: `save` throws, answers `false`, or leaves changes behind. A
  `save` that catches its error and shows it itself is therefore safe, as long as it calls `markSaved()`
  only after success.
- `dirty` replaces `state` where the project already knows whether something changed.
- Where the input goes while the page stays, ask `confirmLeave()` yourself: before another record is loaded
  into the form, or before its dialog closes (`if (await confirmLeave()) close()`). The question then speaks
  of continuing, not of leaving the page.
- An answer counts for the input it was given for: what is typed afterwards is asked about again. With
  `dirty` alone there is nothing to compare, so any entry in a field counts; pass `state` as well where input
  also changes without one, by drag and drop or a button.
- `ask` replaces the dialog with the project's own.

**Signing out** asks before the session ends. On the way to the login page it would be too late: the API
refuses "save" by then. `useLtConfirmLeave()` covers every form on the open pages, and the navigation to the
login page does not ask again, also when it loads the page anew:

```ts
const confirmLeave = useLtConfirmLeave();

async function handleSignOut() {
  if (!(await confirmLeave())) return;
  await signOut();
  await navigateTo('/auth/login');
}
```

### Web Share API

```vue
<script setup>
const { share } = useLtShare();

async function handleShare() {
  await share('Check this out!', 'Amazing content');
  // Uses native share on mobile, clipboard fallback on desktop
}
</script>
```

### Utilities

```typescript
// Tailwind TypeScript helper
const buttonClasses = tw`bg-blue-500 hover:bg-blue-700 text-white`;

// Crypto utilities (for WebAuthn)
const hash = await ltSha256('password');
const base64 = ltArrayBufferToBase64Url(buffer);
const uint8 = ltBase64UrlToUint8Array(base64String);
```

### Error Translation

`useLtErrorTranslation()` turns a backend error such as `#LTNS_0100: Unauthorized - User is
not logged in` into the text for the user's locale, loaded from the API's
`GET /i18n/errors/<locale>`.

```typescript
const { translateError, showErrorToast } = useLtErrorTranslation();

const message = translateError(error); // "Sie sind nicht angemeldet."
showErrorToast(error, 'Anmeldung fehlgeschlagen');
```

**The translations load after the app is mounted, and the start does not wait for them.**
Until they are there, `translateError` returns the developer message (`Unauthorized - User is
not logged in`), never an empty string. A template that renders `translateError(...)` switches
to the translation as soon as it arrives. A toast takes the text it had when it was shown. Code
that has to have the translations first awaits them; a load already in flight is shared, not
repeated:

```typescript
const { loadTranslations, translateError } = useLtErrorTranslation();
await loadTranslations(); // resolves once loaded, or once the load failed (logged, never thrown)
```

**Messages rendered during SSR carry the developer message.** The server loads no translations
by default: that would cost one API request and the whole table in the payload of every page,
for messages that almost always appear after an action in the browser. The client translates
them after the mount. A project that renders errors on the server, such as an `error.vue` for a
failed `useAsyncData`, loads the table there itself, in a plugin of its own:

```typescript
// plugins/error-translations-ssr.server.ts
export default defineNuxtPlugin(async () => {
  await useLtErrorTranslation().loadTranslations();
});
```

The state reaches the client in the payload, so the browser fetches nothing again and hydration
sees the same text as the server. This needs `@nuxtjs/i18n`: without it, the server takes
`errorTranslation.defaultLocale` and the browser its own language, and the two can differ.

## AI Assistant

Headless, provider-agnostic composables for the `@lenne.tech/nest-server` **AI module**
(REST + SSE). All requests use the same auth-aware `ltAuthFetch` (Cookie/JWT) and URL
resolution as the rest of the library. Configure via `ltExtensions.ai`:

```typescript
// nuxt.config.ts
ltExtensions: {
  ai: { enabled: true, basePath: '/ai' }, // basePath must match the nest-server AI controller
}
```

### Chat (streaming, multi-turn)

```vue
<script setup lang="ts">
const { budget, confirm, messages, requiresConfirmation, send, streaming } = useLtAiChat();
</script>
```

`useLtAiChat()` streams the answer token-by-token, tracks the `conversationId`, exposes
the per-response `budget` summary, and drives the confirmation flow for mutating/
destructive actions (`requiresConfirmation` → `confirm()`).

### User-facing prompts ("Vorlagen")

```vue
<script setup lang="ts">
const { create, error, load, loading, prompts, remove, update } = useLtAiPrompts();
await load();
// create({ name: 'Summary', content: 'Summarize {{topic}}', scope: 'user' });
</script>
```

`useLtAiPrompts()` lets any signed-in user manage re-usable prompt snippets. `scope: 'user'`
is private to the owner; `scope: 'tenant'` is shared across the owner's tenant. The list
returned by `load()` is already server-filtered to what the user is allowed to see.

`load()` lists active prompts only, which is what a chat picker offers. A management screen
calls `load({ includeDisabled: true })` (nest-server >= 12.7.0), so a prompt saved with
`enabled: false` stays in the list and can be switched on again:

```typescript
// Settings page: every prompt, disabled ones included
const { load, prompts, update } = useLtAiPrompts();
onMounted(() => load({ includeDisabled: true }));
// The reload after create / update / remove asks for the same list
await update(prompt.id, { enabled: false });
```

Each `useLtAiPrompts()` call has its own list, so the chat picker on the same page stays on
active prompts. An API before 12.7.0 ignores the parameter and lists active prompts only.

### AI status

`useLtAiStatus()` says whether the API's AI module is on, so AI pages and navigation entries can
be shown only then. It reads the public `GET /ai/status` of nest-server: 200 `{ mcp }` while the
module is on, 404 while it is off.

```typescript
// middleware/ai.ts
export default defineNuxtRouteMiddleware(async () => {
  const status = useLtAiStatus();
  await status.load();
  if (!status.enabled.value) {
    return navigateTo('/app');
  }
});
```

- One request per app start. The state is shared (`useState`) and travels from SSR to the
  client, and callers that load at the same time share one request. `load({ force: true })` asks
  again.
- Sent without credentials; the endpoint is public.
- Fails closed. A 404 means "AI is off" and sets no `error`. A network error, a timeout (5 s),
  any other status or a malformed body leaves `enabled` false and sets `error`.
- `GET /ai/status` exists from nest-server 12.3.1. An older API answers 404 as well, so AI reads
  as off there. Gate on this only once your API runs 12.3.1 or later.
- `mcp` says whether the API serves MCP. Show the MCP confirmation switch below only then.

### MCP confirmation switch

Over MCP (Claude Desktop, Claude Code and other clients), nest-server 12.3.0 or later asks the
user before a destructive tool runs, and before a mutating one if the server is configured that
way. Each user may switch the question off for themselves, like a "bypass permissions" mode.
`useLtAiSettings()` reads and changes that switch (`GET/PUT /ai/settings`):

```vue
<script setup lang="ts">
const { enforced, load, settings, update } = useLtAiSettings();
await load();

async function toggle(value: boolean) {
  try {
    await update({ mcpConfirmation: value });
  } catch {
    // `error` holds the message; `settings` keeps the previous value, so the switch snaps back
  }
}
</script>

<template>
  <USwitch
    v-if="settings"
    :model-value="settings.mcpConfirmation"
    :disabled="enforced"
    label="Ask before destructive AI actions over MCP"
    @update:model-value="toggle"
  />
</template>
```

- Mount the switch only once `settings` is loaded (`v-if`). reka-ui's `Switch` decides at mount
  whether it is controlled: mounted with `undefined`, for example while `onMounted(load)` is still
  running, it keeps its own state, and a refused change then stays flipped although `settings`
  kept the old value.
- `settings` is always the value as it takes effect, never just the stored choice. `update()`
  adopts the server's answer instead of the input.
- `enforced` is true when the server fixed the value (`ai.mcp.confirmation.enforced`). Show the
  switch disabled. A change is refused with 403 `#LTNS_0609`, which `update()` throws.
- Switching it off lets an MCP client run destructive tools in this user's name without asking.
  Say so next to the switch. The tool's own `authorize()` check and the admin's `deny` / `ask`
  rules still apply, and other users and the in-app chat are not affected.

### Lower-level + supporting composables

| Composable | Purpose |
|------------|---------|
| `useLtAi()` | One-shot `prompt(input)` and streaming `promptStream(input, handlers)` (POST `/ai/stream`) |
| `useLtAiChat()` | Multi-turn chat state, streaming, budget, confirmation, `stop()`/`clear()`, optional `maxMessages` cap, auto-stop on component unmount |
| `useLtAiConnections()` | User self-service: available connections + `select()` (`selected`/`locked`) |
| `useLtAiSettings()` | The user's own AI settings: the MCP confirmation switch + `update()` (`enforced`) |
| `useLtAiStatus()` | Whether the API's AI module is on (`enabled`, `mcp`), shared state, one request per app start |
| `useLtAiUsage()` | Full token/prompt usage breakdown (`GET /ai/usage`) |
| `useLtAiPrompts()` | User-facing CRUD for re-usable prompt snippets ("Vorlagen", `scope: 'user'` / `'tenant'`) |
| `useLtAiPlaceholders()` | Loads `{{placeholder}}` registry from the backend so slot / prompt editors render a dynamic helper sidebar |
| `useLtAiAdmin()` | Admin CRUD: connections (+ `detectCapabilities`), preferences, budget-limits, slots (incl. `listEffectiveSlots`/`resetSlot`), prompt hints, interactions |

Helpers: `buildLtAiUrl(path)`, `ltAiRequest(method, path, body?)`, `parseLtAiSseStream(response, onEvent, options?)`.
All AI DTOs are exported as `LtAi*` types. The streaming endpoint is consumed via a
`fetch` + `ReadableStream` SSE reader (not `EventSource`, since it is a `POST` with auth).

> **Security note:** `useLtAiAdmin()` is exposed as a regular composable; admin gating
> is enforced server-side (`@Restricted(ADMIN)`). Render admin UI behind a frontend
> route guard for UX, but trust the backend for authorization.

## Offline Sync

Read and write while disconnected, reconcile when back. `useLtOfflineSync()` is the client of the
`@lenne.tech/nest-server` **sync module** (12.2.0 or later); the protocol is
`docs/offline-sync-protocol.md` in nest-server. It is opt-in, both here and on the server:

```typescript
// nuxt.config.ts
ltExtensions: {
  sync: { enabled: true, basePath: '/sync' }, // basePath must match the nest-server sync module
}
```

The API needs a sync model too: `@PersistedModel({ sync })` on the model and `@SyncService` on its
CrudService (nest-server `src/core/modules/sync/README.md`).

```vue
<script setup lang="ts">
const { create, needsLogin, offline, pendingCount, records, remove } = useLtOfflineSync<{ title: string }>('note');

// Works offline: the change shows at once and waits in the outbox until the next sync
const add = (title: string) => create({ title });
</script>

<template>
  <p v-if="offline">Offline — {{ pendingCount }} changes waiting</p>
  <p v-if="needsLogin">Please sign in again; nothing is lost</p>
  <ul>
    <li v-for="note in records" :key="note.id">
      {{ note.data?.title }} <button @click="remove(note.id)">Delete</button>
    </li>
  </ul>
</template>
```

**What it does:**

- Keeps records, cursors and unsent changes in IndexedDB. Each change carries a `mutationId` and
  the `baseVersion` it is based on, so a repeated send never duplicates and a stale one conflicts.
- Syncs at start, on `online`, on focus, shortly after a local change, and after a server hint
  (`GET <basePath>/hints`, read with `fetch` so it signs in with a cookie and a JWT alike). Every
  reconnect of the hint stream pulls once: the server ends the stream on purpose and does not
  replay what it missed. All instances of a tab share one stream per tenant, and a hidden tab
  keeps none open.
- Handles every item status and HTTP status of the protocol: `401` keeps everything (sign in again,
  the same changes go out without duplicates), `410` drops the local records and pulls everything
  again while keeping unsent changes, `403` on a pull drops the model's records, `429`/`503` and
  network errors back off. A refused change is dropped and the record returns to the server's state.
- Tabs share the data: one syncs at a time (Web Locks), the others show the result
  (BroadcastChannel).

**Options:** `idFormat` (`'objectId'` default, `'uuidv7'` for models declared with it),
`onConflict` (default: the server wins; return `{ data }` to send your answer again on top of the
server's version), `tenantId` (`X-Tenant-Id`; records and unsent changes are kept per tenant, so a
change made under one tenant never goes out under another), `pageLimit`, `hints: false`,
`auto: false` (only `sync()` syncs).

**Whose data it is.** The local data belongs to the signed-in user:

| Event | Local data |
|-------|-----------|
| `useLtAuth().signOut()` | The user's own unsent changes are sent (at most 5 s), then the whole database is deleted |
| Another user signs in | Deleted before anything is shown or pulled |
| Session expired, same user signs in again | Kept; the outbox goes out without duplicates |
| Nobody signed in | Nothing shown, changes refused |

A sync answer that arrives after the sign-out or the account switch is discarded, not stored. A
sign-out flow that bypasses `useLtAuth().signOut()` must do the same itself:
`flushLtSyncBeforeSignOut(userId)` and `deleteLtSyncDatabase()` from
`@lenne.tech/nuxt-extensions/lib`. The flush sends only when the local data belongs to `userId`.
`pendingCount` lets the app warn before signing out. A service worker must never cache responses
of `/sync` or `/iam` (nest-server `src/core/modules/sync/SECURITY.md`).

## Tenant Context

The frontend half of nest-server's **multi-tenancy** (`multiTenancy` in its config): nest-server
selects the tenant of a request by a header, and this module sends the user's selected tenant with
every API request in the browser. Opt-in; without the option nothing changes.

```typescript
// nuxt.config.ts
ltExtensions: {
  tenant: true, // or with options:
  // tenant: {
  //   headerName: 'x-tenant-id',           // must match multiTenancy.headerName
  //   cookieName: 'lt-tenant',             // <prefix>-tenant with NUXT_PUBLIC_COOKIE_PREFIX
  //   mineEndpoint: '/tenants/mine',       // the project's list of the user's tenants
  //   roleHierarchy: { member: 1, manager: 2, owner: 3 }, // must match multiTenancy.roleHierarchy
  // },
}
```

nest-server has no tenant model, so **the project provides `mineEndpoint`**: a `GET` that answers
the signed-in user's tenants as `[{ id, name, role }]` (`_id` counts as `id`), without needing a
tenant header (`@SkipTenantCheck()`).

```vue
<script setup lang="ts">
const { currentTenant, hasTenantRole, load, replacedTenant, select, tenants } = useLtTenant();
await load(); // e.g. in a layout or middleware, once the user is signed in
</script>

<template>
  <p v-if="replacedTenant">"{{ replacedTenant.name }}" is no longer available; switched to "{{ currentTenant?.name }}".</p>
  <USelect :model-value="currentTenant?.id" :items="tenants.map((t) => ({ label: t.name, value: t.id }))" @update:model-value="select" />
  <UButton v-if="hasTenantRole('owner')">Settings</UButton>
</template>
```

**`useLtTenant()`:** `tenants`, `currentTenantId` (from the cookie, also during SSR),
`currentTenant`, `currentRole`, `hasTenantRole(role)`, `load()`, `select(id)`, `clear()`,
`replacedTenant`, `isLoading`, `headers`.

- `load()` asks `mineEndpoint`. A selection the list no longer contains is replaced by the first
  tenant and named in `replacedTenant` for a notice; without a selection the first tenant is
  selected. A failed request throws and keeps the selection.
- `select(id)` stores the selection, then calls `refreshNuxtData()`, so the page's data comes from
  the new tenant.
- `hasTenantRole(role)` decides as nest-server decides `@Roles()`: a role of `roleHierarchy` by level
  (a higher one includes the lower ones), any other role by exact match. It is a UX gate; the API
  decides with the membership it reads itself.
- `useLtAuth().signOut()` forgets the list and keeps the selection for the same user's next
  sign-in, without the tenant's name (only the tenant's and the user's id stay on the device;
  `load()` writes the name back). `clear()` forgets the selection too, for an app that wants
  that on sign-out.

**Which requests carry the header.** In the browser, every request to a URL under the API base:
a client plugin wraps `globalThis.fetch`, which `$fetch`, `useFetch`, `ltAuthFetch` and the
generated SDK (`@hey-api/client-fetch`) all call, and `useLtTusUpload()` adds it to its uploads.
(Not `globalThis.$fetch`: in Nuxt 4 an app's `$fetch` is a constant imported from
`#build/fetch`, which a later wrapper never reaches.) Never:

| Request | Why not |
|---------|---------|
| Better-Auth's routes (`auth.basePath`) | nest-server validates a header it finds there; a tenant the user lost would fail the session check itself |
| Offline sync (`sync.basePath`) | The engine sends the tenant of the data's scope: pass `tenantId: currentTenantId.value` to `useLtOfflineSync()` |
| `mineEndpoint` | It lists the tenants without one |
| Another origin | Not the API |
| A request that sets the header itself (any spelling) | The caller's value wins |
| Anything during SSR | The server's globals are shared by every request Nitro serves at once; pass `useLtTenant().headers` yourself |

**Whose selection it is.** The cookie holds the tenant together with the user who selected it. For
anybody else it counts as no selection: after an expired session (which deletes no cookie) the next
user on the device never sends the previous user's tenant, after a sign-out it starts in its own
first tenant. The same user signing in again keeps it.

Outside a component: `getLtTenantId()`, `getLtTenantHeaderFor(url)`, `clearLtTenant()` and
`hasLtTenantRole()` from `@lenne.tech/nuxt-extensions/lib`.

## i18n Support

The package works **with or without** `@nuxtjs/i18n`:

| Setup | Language | Text Source |
|-------|----------|-------------|
| **Without i18n** | German | Hardcoded fallback texts |
| With i18n, Locale: `de` | German | From `de.json` |
| With i18n, Locale: `en` | English | From `en.json` |
| With i18n, other Locale | English | Fallback to `en.json` |

## API Reference

### Composables

| Composable | Description |
|------------|-------------|
| `useLtAuth()` | Better-Auth integration with session, passkey, 2FA, social sign-in, password change + reset |
| `useLtAuthClient()` | Direct access to the Better-Auth client singleton (`twoFactor.*`, `admin.*`, `passkey`, `signIn.social`) |
| `useLtErrorTranslation()` | Translate backend error codes to user-friendly messages |
| `useLtTusUpload()` | TUS protocol file uploads with pause/resume |
| `useLtFile()` | File utilities (size formatting, URLs, smaller image versions) |
| `useLtShare()` | Web Share API with clipboard fallback |
| `useLtList()` | Search, sort, paging, selection and states of a list, in the browser or through the API |
| `useLtConfirm()` | Ask before an action, answers `true` or `false` |
| `useLtUnsavedChanges()` | Ask before a page with unsaved input is left |
| `useSystemSetup()` | First admin creation: setup status, HTTP-setup release + token (nest-server >= 12.4.0) |
| `useLtAi()` | One-shot `prompt()` + streaming `promptStream()` for the nest-server AI module |
| `useLtAiChat()` | Multi-turn chat state, streaming, budget summary, confirmation gate, `maxMessages` cap |
| `useLtAiConnections()` | User self-service connection list + `select()` |
| `useLtAiSettings()` | The user's own AI settings (MCP confirmation switch, nest-server >= 12.3.0) |
| `useLtAiStatus()` | Whether the API's AI module is on and serves MCP (public `GET /ai/status`) |
| `useLtAiUsage()` | Token/prompt usage breakdown per user / tenant |
| `useLtAiPrompts()` | User-facing prompt snippet CRUD (`'user'` / `'tenant'` scope) |
| `useLtAiPlaceholders()` | Loads the backend's `{{placeholder}}` registry |
| `useLtAiAdmin()` | Admin CRUD for connections, preferences, budget limits, slots, prompt hints, interactions |
| `useLtOfflineSync()` | Offline read/write of one model, synced with the nest-server sync module (opt-in) |
| `useLtTenant()` | Tenant context for nest-server multi-tenancy: list, selection, role check, header on every API request (opt-in) |

### Components

| Component | Description |
|-----------|-------------|
| `<LtDataTable>` | Table for a list, on Nuxt UI's `UTable` (Nuxt UI >= 4.13) |
| `<LtTransitionFade>` | Opacity fade transition |
| `<LtTransitionFadeScale>` | Fade with scale transition |
| `<LtTransitionSlide>` | Slide from right transition |
| `<LtTransitionSlideBottom>` | Slide from bottom transition |
| `<LtTransitionSlideRevert>` | Slide from left transition |

### Utilities

| Utility | Description |
|---------|-------------|
| `tw` | Tailwind TypeScript helper |
| `toLtListParams()` | `limit`, `offset`, `search` and `sort` for a list request |
| `ltSha256()` | SHA256 hash function |
| `ltArrayBufferToBase64Url()` | ArrayBuffer to base64url conversion |
| `ltBase64UrlToUint8Array()` | Base64url to Uint8Array conversion |
| `createLtAuthClient()` | Auth client factory for custom configuration |
| `registerLtAuthPlugins()` | Register custom Better Auth plugins |

## Related Projects

| Project | Description |
|---------|-------------|
| [nuxt-base-starter](https://github.com/lenneTech/nuxt-base-starter) | Frontend starter template (uses this package) |
| [nest-server-starter](https://github.com/lenneTech/nest-server-starter) | Backend starter template (Better-Auth backend) |
| [@lenne.tech/nest-server](https://github.com/lenneTech/nest-server) | Backend framework with Better-Auth support |
| [@lenne.tech/cli](https://github.com/lenneTech/cli) | CLI tool for fullstack project initialization |

## Fullstack Architecture

```
+-------------------------------------------------------------+
|                     Your Fullstack App                       |
+-----------------------------+-------------------------------+
|         Frontend            |           Backend              |
|    (nuxt-base-starter)      |    (nest-server-starter)       |
+-----------------------------+-------------------------------+
|  @lenne.tech/nuxt-extensions|   @lenne.tech/nest-server     |
|  - useLtAuth()              |   - CoreBetterAuthModule      |
|  - useLtTusUpload()         |   - CoreFileModule            |
|  - <LtTransition*>          |   - CoreUserModule            |
+-----------------------------+-------------------------------+
```

## Development

```bash
# Install dependencies (the repository pins pnpm in `packageManager`)
pnpm install

# Generate type stubs
pnpm run dev:prepare

# Develop with playground
pnpm run dev

# Build the module
pnpm run build

# Run tests
pnpm test

# Everything a merge needs: audit, lint, types, tests, build, package manifest
pnpm run check
```

## License

[MIT](./LICENSE)

<!-- Badges -->
[npm-version-src]: https://img.shields.io/npm/v/@lenne.tech/nuxt-extensions/latest.svg?style=flat&colorA=020420&colorB=00DC82
[npm-version-href]: https://npmjs.com/package/@lenne.tech/nuxt-extensions

[npm-downloads-src]: https://img.shields.io/npm/dm/@lenne.tech/nuxt-extensions.svg?style=flat&colorA=020420&colorB=00DC82
[npm-downloads-href]: https://npm.chart.dev/@lenne.tech/nuxt-extensions

[license-src]: https://img.shields.io/npm/l/@lenne.tech/nuxt-extensions.svg?style=flat&colorA=020420&colorB=00DC82
[license-href]: https://npmjs.com/package/@lenne.tech/nuxt-extensions

[nuxt-src]: https://img.shields.io/badge/Nuxt-020420?logo=nuxt
[nuxt-href]: https://nuxt.com
