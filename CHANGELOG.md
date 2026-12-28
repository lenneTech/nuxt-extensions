# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/). Versions follow
the scheme in the README section "Versioning": MAJOR is the Nuxt major, MINOR is a change you have
to act on when you update, PATCH is a fix or addition you can take as it is.

## [4.1.8] - 2026-12-28

Nothing to change when you update.

### Added

- `useLtConfirmLeave()` asks for every form with `useLtUnsavedChanges()` before signing out, while "save" still
  works. See the README, "Unsaved Changes".

### Changed

- `confirmLeave()` of `useLtUnsavedChanges()` no longer speaks of leaving the page: "If you continue now, your
  changes will be lost." with "Keep editing" (`unsavedReplaceDescription`, `unsavedKeepEditing` in
  `ltConfirm.labels`). Links and the back button ask as before.

### Fixed

- An answer to the question counts only for the input it was given for: what is typed while a slow navigation
  still runs is asked about again.
- After such an answer the browser no longer adds its own question when the app reloads the page.

## [4.1.7] - 2026-12-28

Nothing to change when you update.

### Added

- `<LtDataTable max-height="100%">` fills its parent and scrolls inside itself, for a page that is one list.
- `useLtList({ refresh })` for a list that brings its own `data`, such as `refresh` of `useAsyncData()`.

### Fixed

- "Try again" did nothing in a list that brings its own `data`. It now calls `refresh`, and is hidden without one.
- `<LtDataTable>` failed the type check (TS2590) in a project with a vendored core, Nuxt's
  `experimental.typedPages` and many pages. The behaviour is unchanged.
- `<LtDataTable>` failed the type check (TS4104) in a project with a vendored core and Nuxt UI below 4.13, even
  when the project never used it.
- The page size of `<LtDataTable>` took the full width where a project makes every select `w-full`.

## [4.1.6] - 2026-12-28

Nothing to change when you update. An app that uses none of the new parts downloads no additional JavaScript.

### Added

- **`<LtDataTable>` and `useLtList()`**: lists with search, sort, paging, a selection bound to the record and
  separate states for loading, no data, no results and errors, for rows in the browser or a paged API. The
  table needs Nuxt UI 4.13 or newer; `useLtList()` works without it, for cards or an own layout.
  `toLtListParams()` builds the request parameters. README, "Lists and Tables".
- **`useLtConfirm()`** asks before an action: focus on "Cancel" for destructive ones, optionally with a text
  to type. README, "Confirm Dialog".
- **`useLtUnsavedChanges()`** asks before a page with unsaved input is left, and keeps the page open when
  saving fails. README, "Unsaved Changes".

### Changed

- Development only: tar 8.2.2 and minimatch 11.0.28 in the build tooling, `@vitejs/plugin-vue` and `vue-router`
  for the component tests. The runtime dependency is unchanged.

## [4.1.5] - 2026-12-28

Nothing to configure when you update. One thing to check: a page that shows personal data or a token,
is reachable without a session cookie and lies outside `/app`, `/admin` and `/auth` (for example
`/invite/<token>`) belongs in `htmlCompression.excludePaths`. Pages for signed-in visitors are recognised.

### Added

- **Delivered pages are compressed.** On a Node server, public pages go out as Brotli or gzip, and the
  built JS and CSS files are compressed during the build. Up to now both went out at full size unless a
  reverse proxy compressed them. A page that belongs to a visitor stays uncompressed, because the size of
  a compressed answer can reveal its content (BREACH): a session, token or CSRF cookie, an
  `Authorization` header, a token in the query, `/app`, `/admin` and `/auth`. A project that compresses
  itself or sets `nitro.compressPublicAssets` keeps its setting. Turn it off with
  `ltExtensions.htmlCompression.enabled: false`. README, "Compression".
- **`useLtFile().getImageUrl(id, width)` and `getImageSrcset(id, { maxWidth })`** point at smaller
  versions of an image, which nest-server 12.24.1 creates with `file.imageVariants` (off by default). An
  older API answers with the stored image. The offered widths are set in `ltExtensions.imageVariants.widths`.

### Changed

- The auth middleware pattern in `CLAUDE.md` lets unknown addresses through to the 404 page instead of
  sending them to the login. If your middleware guards every address, add the same line.
- Built and tested against better-auth and `@better-auth/passkey` 1.7.32, the version nest-server 12.24.1
  uses. The peer range stays `>=1.7.16 <1.8.0`.
- Development dependencies: vue-tsc 3.4.5; in the build tooling tar 8.2.1, minimatch 11.0.27. The runtime
  dependency is unchanged.

## [4.1.4] - 2026-12-24

Nothing to do when you update. Dependency maintenance, no change to the module's code.

### Changed

- Built and tested against better-auth and `@better-auth/passkey` 1.7.31, the version nest-server
  12.20.2 uses. The peer range stays `>=1.7.16 <1.8.0`.
- Development dependencies: cross-spawn 8.0.0, vue-tsc 3.4.4, oxlint 1.99.0, oxlint-tsgolint 7.1.2000,
  oxfmt 0.84.0; in the build tooling minimatch 11.0.22. The runtime dependency is unchanged.

## [4.1.3] - 2026-12-23

Nothing to do when you update. Client support for two-factor codes by e-mail (nest-server 12.20.1),
and dependency maintenance.

### Added

- **Two-factor codes by e-mail.** For an API with `betterAuth.twoFactor.otp` (nest-server 12.20.1, off
  unless configured): `twoFactor.sendOtp()` mails a sign-in code and `twoFactor.verifyOtp()` finishes
  the sign-in, on `useLtAuth()` and `useLtAuthClient()`. As with `verifyTotp()`, the session token in
  the answer never reaches application code or the readable token cookie.
- **`useLtAuth().twoFactorMethods`** holds the second factors the waiting sign-in can be finished with
  (`'totp'`, `'otp'`), as the API named them for this user. Offer the e-mail code only while it
  contains `'otp'`. New type `LtTwoFactorMethod`.
- **`useLtAuth().twoFactor.enable({ method: 'otp', password })`** stores the signed-in user with
  `twoFactorEnabled: true`, because the API turns the e-mail code on at once. Turning on the
  authenticator app works as before.

README, "Two-factor codes by e-mail", shows the flow, the backup codes and the error codes.

### Changed

- Development dependencies: vue 3.5.48; in the build and test tooling domutils 4.1.2 (security
  advisories, through css-select 7), ws 8.23.4, tar 8.1.12, minimatch 11.0.21, brace-expansion 5.1.6.
  The runtime dependency and the peer ranges are unchanged.

## [4.1.2] - 2026-12-17

Nothing to do when you update. A fix for uploading the same file twice, and dependency maintenance.

### Fixed

- **Uploading a file that was already uploaded no longer starts with a 404.** tus-js-client keeps the
  resume entry of a finished upload in localStorage by default, so `useLtTusUpload()` tried to resume
  the same file against that upload, which nest-server deletes once it is complete: `HEAD /tus/<id>`
  answered 404 (an error in the console and a wasted request) before a new upload started. The entry
  is now removed when an upload finishes (`removeFingerprintOnSuccess`), as ng-base does. A paused or
  interrupted upload still resumes. Entries an older version left behind are cleared after their
  first 404, as before.

### Changed

- Development dependencies: better-auth and @better-auth/passkey 1.7.30 (the version nest-server
  tests), @nuxt/ui 4.13.3, vue-tsc 3.4.2, oxlint 1.98.0, oxfmt 0.83.0; the overrides in the build and
  test tooling raised (brace-expansion 5.1.5, minimatch 11.0.13, tar 8.1.9, ws 8.23.3). The runtime
  dependency and the peer ranges are unchanged.

## [4.1.1] - 2026-12-13

Nothing to do when you update. Fixes for the JWT opt-in of 4.1.0, the type check of vendor-mode
projects, and dependency maintenance.

### Fixed

- **A failed `/features` request at app start no longer stops JWT renewal for the tab.** In 4.1.0 the
  next `useLtAuth()` call took the empty features of the failed request as an answer, so an API that
  reports `jwt: true` was asked for no JWT until a reload, and requests failed with 401 once the JWT
  expired. Only an answer counts now, and the next `useLtAuth()` call asks again. A 200 whose body is
  no object (an HTML page from a wrong API URL or a proxy) counts as a failed request too.
- **A `jwt: false` answer that arrives after a sign-out no longer signs the user back in on screen.**
  It could write the signed-out user's name and e-mail back into `lt-auth-state`.
- **JWT mode on an API that answered `/features` without `jwt: true` goes on on the session cookie.**
  In 4.1.0 such an app kept sending its expired JWT, every request failed with 401, and the user stayed
  signed in by name until they signed in again. At the next 401 the interceptor now checks the session
  with the cookie alone and, when it is alive, deletes the JWT and switches to cookie mode. It never
  does this while the API reports `jwt: true` or before it answered: there nest-server also accepts the
  JWT cookie as the credential, and with `cookies: false` a short `/token` failure would have signed a
  live user out.
- **Vendor-mode projects pass `typecheck` again.** Since 4.0.9 the vendored `app/core/module.ts`
  failed with TS2322 on `tenant.roleHierarchy`; npm mode was not affected.

### Changed

- Development dependencies: pnpm 11.29.1 (a security release of pnpm), nuxt 4.7.1 in the playground,
  the lockfile refreshed within its ranges, and the postcss override raised to 8.5.35. better-auth
  stays 1.7.29, the version nest-server uses. The runtime dependency and the peer ranges are unchanged.

## [4.1.0] - 2026-12-11

Most projects do nothing. The app now uses a JWT only when the API reports `jwt: true` in
`GET <basePath>/features`, and otherwise stays on the httpOnly session cookie. Read
[`migration-guides/4.0.x-to-4.1.0.md`](migration-guides/4.0.x-to-4.1.0.md) if your app relies on JWT
mode: from nest-server 12.16.0 on, an API with cookies reports `jwt: false` unless
`betterAuth.jwt: true` is set.

### Changed

- **No `/token` request, and so no JWT mode, unless `/features` reports `jwt: true`.** Up to 4.0.12
  every API that did not report `jwt: false` was asked, including one without the flag and one whose
  features request failed, and a broken `/token` went unnoticed. A missing flag or a failed features
  request now means no JWT; a failed request is not remembered, so the next JWT request asks again.
  `switchToJwtMode()`, `refreshJwtToken()` and `attemptLtJwtSwitch()` return `false` there. A JWT the
  sign-in answer carries (`cookies: false`, 2FA, social sign-in) is stored as before.
- Development dependencies: vue-tsc 3.4.1, oxlint 1.97.0, oxfmt 0.82.0, @nuxt/ui 4.13.2,
  @playwright/test 1.65.2, @types/node 26.6.12; the overrides in the build and test tooling raised
  (glob 14.0.9, minimatch 11.0.12, tar 8.1.7), and new ones for css-what 8.1.0 and ws 8.23.2. better-auth
  stays 1.7.29, the version nest-server uses. The runtime dependency and the peer ranges are unchanged.

### Added

- **`jwt: false` ends a JWT mode stored before.** On the next features answer `lt-jwt-token` is
  deleted and the user goes on on the session cookie, so existing users move over on their next
  visit. Only an explicit `false` does this; an unknown flag deletes nothing.
- **A broken `/token` on an API that reports `jwt: true` is reported once in the console**: every
  status but 401/403, a 2xx without a JWT, or no connection.

## [4.0.12] - 2026-12-09

Nothing to do when you update. Server-side rendering no longer sends a `/token` request after a
401, and the README explains why server-side requests share one rate-limit bucket.

### Fixed

- **`useLtAuth().fetchWithAuth()` no longer asks `/token` during SSR.** On the server it retried a
  401 with a fresh JWT whenever the request's `lt-auth-state` cookie claimed a user, and anybody can
  forge that cookie. The `/token` request carried no cookie, so it never succeeded; it only counted
  in Better Auth's rate-limit bucket, which every server-side request shares. A 401 during SSR now
  goes back to the caller as it is, and `requestLtJwt()` sends nothing on the server, as ng-base
  does. Nothing changes in the browser.

### Added

- README, "SSR requests reach the API with the app server's address…": every SSR request reaches
  the API with the app server's address, whether over `NUXT_API_URL` or the public URL, so Better
  Auth counts them in one bucket per path for all visitors (429 after 100 requests without a
  10-second pause between two). It says what to avoid in SSR code: a Better-Auth route every
  visitor can trigger (ask nest-server's `GET <basePath>/session` instead), forwarding a client IP
  yourself, and a Nitro proxy for the auth routes outside development. nest-server's own
  `betterAuth.rateLimit` skips `/features` by default from 12.15.4 and 11.46.14 on.

### Changed

- Development dependencies: fake-indexeddb 6.2.9; the overrides in the build and test tooling
  raised (tar 8.1.5, minimatch 11.0.11, glob 14.0.8, brace-expansion 5.1.4, @tiptap 3.35.2), and a
  lockfile refresh within the existing ranges. better-auth stays 1.7.29, the version nest-server
  uses. The runtime dependency and the peer ranges are unchanged.

## [4.0.11] - 2026-12-05

Nothing to do when you update. Maintenance release: no runtime code changed, and the built module
is the same as in 4.0.10 apart from one comment.

### Changed

- Two source comments no longer name an internal machine or a project; one of them is part of the
  published type declarations and of the vendored core.
- Development dependencies: nuxt and @nuxt/schema 4.7.1, @vue/server-renderer 3.5.47, oxlint
  1.96.0, oxfmt 0.81.0, the versions nuxt-base-template now uses. tar 8.1.2 for @mapbox/node-pre-gyp
  in the build tooling, the minimatch override widened for an advisory of 2026-12-04, and a lockfile
  refresh within the existing ranges. The runtime dependency and the peer ranges are unchanged.

## [4.0.10] - 2026-12-02

Nothing to do when you update. A sign-up that still needs email verification no longer counts as a
sign-in.

### Fixed

- **`useLtAuth().signUp.email()` signs nobody in when the API requires email verification.** With
  email verification on, nest-server revokes the session it just created and answers
  `emailVerificationRequired: true` with the user but no session. The composable took that user as
  a sign-in: it wrote them into `lt-auth-state` for a session that no longer existed and asked
  `/iam/token` for a JWT, which answered 401 on every such sign-up. It now returns the answer
  untouched and writes nothing; read the flag to send the user to the verification notice. ng-base
  already behaves this way.

### Changed

- Development dependencies: better-auth and @better-auth/passkey 1.7.29, the version nest-server
  and both starters already test and pin; the peer range `>=1.7.16 <1.8.0` is unchanged. tar 8.0.4
  for @mapbox/node-pre-gyp in the build tooling (19 tar advisories since 2026-12-01, fixed only in
  tar 8), the minimatch override raised for three advisories of 2026-12-01, and a lockfile refresh
  within the existing ranges. The runtime dependency is unchanged.

## [4.0.9] - 2026-12-01

Nothing to do when you update. An opt-in tenant context for nest-server's multi-tenancy, and a
session check or JWT that arrives after a sign-out no longer signs the user back in.

### Added

- **Tenant context for nest-server's `multiTenancy` (`ltExtensions.tenant`, opt-in).**
  `useLtTenant()` loads the signed-in user's tenants from an endpoint the project provides
  (`mineEndpoint`, default `/tenants/mine`, answering `[{ id, name, role }]`), keeps the selection
  in a cookie that SSR reads too, and offers `currentTenant`, `currentRole`, `hasTenantRole()`
  (nest-server's role hierarchy, `roleHierarchy`), `load()`, `select()` and `clear()`. In the
  browser every request to the API carries the selected tenant as `x-tenant-id` (`headerName`):
  `$fetch`, `useFetch`, `ltAuthFetch`, the generated SDK and `useLtTusUpload()`. Never to Better
  Auth's routes, offline sync, `mineEndpoint` or another origin, and never during SSR, where a
  request passes `useLtTenant().headers`. The selection counts only for the user who made it;
  `useLtAuth().signOut()` keeps it for that user's next sign-in, without the tenant's name.
  `getLtTenantId()`, `getLtTenantHeaderFor()`, `clearLtTenant()` and `hasLtTenantRole()` are in
  `/lib`. Without the option nothing changes. README, "Tenant Context".

### Fixed

- **Nothing started before a sign-out writes after it.** A `get-session` answer that
  `validateSession()` was still waiting for when the user signed out went through `setUser()`:
  name and e-mail were back in `lt-auth-state`, the page showed the user signed in again, and a
  guest guard sent the login page on to the app. A JWT requested before the sign-out (the
  background fetch after a session check, or the retry after a 401) was stored when it arrived
  after it. Both are dropped now; a sign-in after the sign-out works as before.

### Changed

- Development dependencies: @types/node 26.6.11, vitest and @vitest/coverage-v8 5.1.2,
  oxlint-tsgolint 7.0.2009, cross-spawn 7.1.2 (GHSA-ghv9-86vm-4v8m in the build tooling). The
  workspace overrides moved to the newest patched versions, the glob ones widened for
  GHSA-qxr8-q827-836c, and the lockfile was refreshed (among others @nuxt/icon 2.6.4). The
  runtime dependency and peer ranges are unchanged; still tested against better-auth 1.7.19.

## [4.0.8] - 2026-11-26

Nothing to do when you update. A maintenance release.

### Changed

- **The documentation of `resolveLtCookiePrefix()` no longer names `storagePrefix`.** No such
  option exists: nuxt-base-starter stopped reading it in 2025 and removed
  `NUXT_PUBLIC_STORAGE_PREFIX` from its `.env.example` in 4.0.7. The rule it explained stays: the
  auth cookie names follow `cookiePrefix` (`NUXT_PUBLIC_COOKIE_PREFIX`) only, never a value set for
  another purpose.
- Development dependencies: @types/node 26.6.9 and a lockfile refresh within the existing ranges.
  The runtime dependency and peer ranges are unchanged; still tested against better-auth 1.7.19.

## [4.0.7] - 2026-11-25

Nothing to do when you update. A visitor whose session ended is taken to the login page again by
the next request that answers 401.

### Fixed

- **After `validateSession()` signed out a user the API had no session for, the next 401 leads to
  the login page again.** Since 4.0.6 `validateSession()` clears a cached user once `get-session`
  confirmed the session is gone. The visitor could still be on a protected page then, and the 401
  interceptor ignores a 401 without a signed-in user: the page stayed, shown as signed out, with
  every request failing until the visitor navigated. Up to 4.0.5 the first 401 there confirmed the
  dead session and redirected to the login page with `?redirect=`; it does so again. The
  interceptor still ignores a 401 when nobody was signed in on this page load.

## [4.0.6] - 2026-11-25

Nothing to do when you update. After a page load, JWT mode sends the stored JWT from the first
request on, and a user whose API session is gone is signed out instead of shown as signed in.

### Fixed

- **`validateSession()` keeps JWT mode.** On every app start and hard reload it set the
  signed-in user to cookie mode and fetched a new JWT from `/iam/token`; until that answered,
  requests went out without the stored JWT. With nest-server `cookies: false` they then depended
  on the API reading the JWT cookie, which with `COOKIE_PREFIX` works only from nest-server
  12.11.2 on. The signed-in user now keeps JWT mode while a JWT is stored, as in ng-base; the
  stored JWT goes out while the new one is fetched in the background, so a page load still
  extends a sign-in with `cookies: false`. Another user, or JWT mode without a stored JWT, still
  starts on the cookie session.
- **`validateSession()` signs out a user the API has no session for.** When `get-session` answered
  without a session while `lt-auth-state` still held a user, the cached user counted as signed in:
  the page showed the user's name while every protected request failed, until one of them
  answered 401. It now calls `clearUser()` and returns `false`, after a direct `get-session`
  confirmed that the session is gone (within 10 seconds, like the session request). JWT mode with
  a stored JWT, a timeout and a failed request keep the user, and unsent offline-sync changes
  stay, as after any expired session.

### Changed

- Development dependencies: nuxt and @nuxt/schema 4.7.0 (@nuxt/kit resolves 4.7.0 within
  `^4.0.0`), pnpm 11.29.0, and a lockfile refresh within the existing ranges. The runtime dependency
  and peer ranges are unchanged; still tested against better-auth 1.7.19.

## [4.0.5] - 2026-11-24

Nothing to do when you update. Against nest-server 12.11.0 in JWT mode, turning 2FA on and changing
the password with `revokeOtherSessions` keep the app signed in on the new session; turning 2FA off
does so from nest-server 12.11.1 on.

### Fixed

- **The JWT of an answer that replaced the session is stored by the client too.** nest-server
  12.11.0 binds every JWT to its session. Where the body carries a token (`cookies: false`, or
  `exposeTokenInBody`), it answers `two-factor/verify-totp`, `verify-backup-code` and
  `change-password` with the JWT of the session that is valid afterwards, and from 12.11.1 on also
  `two-factor/disable` and `two-factor/enable`. Turning 2FA on or off and changing the password with
  `revokeOtherSessions` replace the session, so the JWT stored before is refused from then on.
  `useLtAuthClient().twoFactor.verifyTotp()`, `verifyBackupCode()`, `enable()`, `disable()` and
  `changePassword()` now store a JWT the answer carries in `lt-jwt-token`; the auth mode stays as it
  is. `useLtAuth().twoFactor.verify*` already took it without a `/iam/token` request. A token that is
  not a JWT is removed from the answer and never stored; for `changePassword()` with
  `revokeOtherSessions` that is new, its answer used to hand the session token to the caller.
- **`setUser(user)` without a mode no longer leaves JWT mode.** Updating the signed-in user (same
  `id`), as `setUser({ ...user.value, twoFactorEnabled: true })` after turning 2FA on does, keeps the
  current auth mode. Before, every call without a mode switched to cookie mode, and the JWT the client
  had just stored was no longer sent. Any other user still starts on the cookie session.

### Documentation

- `signIn.social` with `idToken`: nest-server 12.11.0 refuses it with `ID_TOKEN_NOT_SUPPORTED` unless
  the provider sets `disableIdTokenSignIn: false`. The redirect shape is unchanged.
- `GET /iam/features` reports `emailAndPassword` (nest-server 12.11.0); `false` means no sign-in with
  email and password, a missing field means on.
- The documentation site under `docs/` (new in this release) carries the same changes.

### Changed

- Development dependencies: @nuxt/ui 4.13.1 (the unit-test stub now provides `useAppConfig()`),
  oxlint 1.95.0, oxfmt 0.80.0, the brace-expansion security override raised to 5.1.0, and a lockfile
  refresh within the existing ranges. The built output is unchanged by them. Still tested against
  better-auth 1.7.19; the runtime dependency and peer ranges are unchanged.

## [4.0.4] - 2026-11-23

Nothing to do when you update. An API that hands out no JWT (nest-server with `betterAuth.jwt: false`)
is no longer asked for one.

### Fixed

- **No `/iam/token` request against an API without JWT.** nest-server with `betterAuth.jwt: false`
  reports `jwt: false` in `GET /iam/features` and answers `/iam/token` with 404. `useLtAuth()` and
  `ltAuthFetch` still asked for a JWT after every sign-in, every session check and every 401: one or
  two 404s with a console error on every page load of a cookie-only project. Once the features say
  `jwt: false`, no JWT is requested any more, and a request at app start waits for features still on
  their way. This also holds when the features were fetched during SSR and reached the browser in the
  payload. An API that reports `jwt: true`, an API without the flag, and a failed features request
  keep the previous behaviour. There is no module option for it: the API is the one source.

### Changed

- Development dependencies: @vue/server-renderer 3.5.46 (vue 3.5.46 in the lockfile with it),
  oxlint-tsgolint 7.0.2008, security overrides raised to the newest patch (@tiptap/core and
  @tiptap/pm 3.35.0, source-map-js 1.2.4), and a lockfile refresh within the existing ranges.
  The built output is unchanged by them. Still tested against better-auth 1.7.19; the runtime
  dependency and peer ranges are unchanged.

## [4.0.3] - 2026-11-19

Nothing to do when you update. Sign-in through a social provider is now part of the auth client and
`useLtAuth()`, and a profile photo stored inline no longer signs users out on the next page load.

### Added

- **`signIn.social` on `useLtAuth()` and `useLtAuthClient()`** for the social providers the API
  configures (`betterAuth.socialProviders` in nest-server; `GET /iam/features` lists them as
  `socialProviders`). Without `idToken` the browser goes to the provider and comes back to
  `callbackURL` signed in, or to `errorCallbackURL` with `?error=`; both must be absolute URLs of an
  origin the API trusts. With `idToken` (an app inside a host that already knows the user, such as
  Microsoft Teams) the user is signed in at once, on the cookie session, with the JWT fetched from
  `/iam/token`. `additionalParams: { prompt: 'none' }` asks the provider for a silent sign-in. As in
  the 2FA answers, the session token Better-Auth puts into the body is removed before your code sees
  it. New type `LtSocialSignInParams`; README section "Social Sign-In".

### Fixed

- **An inline profile photo no longer signs users out.** Better-Auth's Microsoft provider stores the
  photo as a `data:` URL in `user.image`. Written into the `lt-auth-state` cookie, a few KB of it
  pushed the cookie past the browser's limit of 4096 bytes; the browser dropped it without an error,
  and the next page load found a signed-in user signed out (with a silent sign-in on the login page,
  a loop). Every writer of the auth state now leaves a `data:` image out: `user.value.image` is
  `undefined` for such a user, while an `http(s)` URL or a path stays as it is. An app that shows the
  photo reads it from the session answer (`GET <basePath>/get-session`).

### Changed

- The audit suppression of GHSA-gcqx-w48m-w2h4 (deepmerge, build tooling only) is gone: GitHub
  withdrew the advisory on 2026-11-16, and `pnpm audit` is clean without it. This affects only this
  repository's `check`.
- Development dependencies: @nuxt/module-builder 1.0.4, @nuxt/ui 4.12.2, vitest 5.1.1,
  @playwright/test 1.65.1, oxlint 1.94.0, oxfmt 0.79.0, oxlint-tsgolint 7.0.2007, security
  overrides raised to the newest patch in their major, and a lockfile refresh within the existing
  ranges. The built JavaScript is unchanged by them; six type declarations in `dist/` now import
  their types from `nuxt/app` instead of `#app`. Still tested against better-auth 1.7.19; the runtime
  dependency and peer ranges are unchanged.

## [4.0.2] - 2026-11-11

Nothing to do when you update. `buildLtPublicApiUrl()` is now auto-imported, and the documentation
says which of the two URL builders belongs in HTML.

### Added

- **`buildLtPublicApiUrl()` is auto-imported and exported from `@lenne.tech/nuxt-extensions/lib`.**
  It returns the API URL the browser uses, during SSR too: `NUXT_PUBLIC_API_URL` + path, or `/api`
  + path behind the dev proxy. Use it for every API URL that ends up in HTML: `src`, `href`,
  `srcset`, a CSS `url()`, a `useState` value. `buildLtApiUrl()` and `getLtApiBase()` are for
  requests only: during SSR they return the server-only `NUXT_API_URL`, and rendered into a page
  that internal address (`http://api:3000`) reaches every visitor, so images and downloads break in
  production only. A project with a vendored core shipped exactly that. The file links of
  `useLtFile()` already use the public address (since 4.0.0).

  ```vue
  <img :src="buildLtPublicApiUrl(`/users/${user.id}/avatar`)" alt="">
  ```

### Changed

- **Tested against better-auth 1.7.19** (from 1.7.16). The peer range stays `>=1.7.16 <1.8.0`;
  nuxt-base-starter and nest-server-starter pin 1.7.19, so keep api and app on the same version.
- Publishing goes through npm Trusted Publishing (OIDC) only; the `NPM_TOKEN` fallback is removed
  (DEV-3143). A failed OIDC exchange now fails the publish instead of publishing without provenance.
- Two release gates fail as soon as the internal API host appears in rendered HTML:
  `test/ssr-api-url-in-html.test.ts` (part of `check`) and `check:consumer`, which now renders a
  page on the built Nitro server with `NUXT_API_URL` set (part of `release`).
- Development dependencies: oxlint 1.93.0, oxfmt 0.78.0, fake-indexeddb 6.2.8, and a lockfile
  refresh within the existing ranges (node-forge 1.4.3 in the development tree for the advisories
  of 2026-11-10). The runtime dependency ranges are unchanged.

## [4.0.1] - 2026-11-07

Nothing in the package changes for projects. This release changes how it is published, and it is
the first one published that way.

### Changed

- **Releases are published through npm Trusted Publishing (OIDC)** (DEV-3143). `publish.yml`
  runs `npm publish` with a short-lived token that npm issues for each workflow run. It no longer
  uses `JS-DevTools/npm-publish` with a long-lived `NPM_TOKEN`; an expired one left 1.16.0 tagged
  but missing from npm. Each version now carries a provenance attestation on npm, so you can check
  which commit and which workflow run built it. The workflow publishes the build the release gates
  checked (`--ignore-scripts`, as before) and pins npm to major 12.

### Fixed

- **`check:manifest` works with npm 12.** npm 12 prints `npm pack --json` as an object keyed by
  package name instead of an array, and the script stopped with a `TypeError`. This affects only
  this repository's `check`; the package is unchanged.

## [4.0.0] - 2026-11-07

First release on the new version scheme, with three changed defaults. **The major is now the Nuxt
major**: 4.x is the line for Nuxt 4. 2.x and 3.x were never published; 4.0.0 follows 1.28.0
directly and is no rewrite. From here on a MINOR is a change you have to act on when you update
(behaviour, code or configuration), and a PATCH is a fix or addition you can take as it is. A
breaking change ships as a MINOR; the major moves only with Nuxt. See
`migration-guides/1.x-to-4.0.0.md`.

### Breaking

- **The default TUS endpoint is `/tus`** (DEV-4072), nest-server's TUS path. It was
  `/files/upload`, which nest-server does not serve, so every project had to set the endpoint
  itself. A project that set `tus.defaultEndpoint` (the starter sets `'/tus'`) is not affected. One
  that relied on the old default sets `defaultEndpoint: '/files/upload'` or
  `NUXT_PUBLIC_LT_EXTENSIONS_TUS_DEFAULT_ENDPOINT=/files/upload`.
- **`auth.enableAdmin` defaults to `false`** (DEV-4076). nest-server registers no Better-Auth
  `admin()` plugin, so every `admin.*` call answered 404, and `admin.createUser` /
  `admin.setUserPassword` are the only methods this module sends unhashed. Set `enableAdmin: true`
  only for a backend that serves the admin routes. `useLtAuth()` warns once when it is on and
  `/iam/features` reports no `admin`. `isAdmin` is not affected.
- **`useLtFile()` builds its file URLs on the API** (DEV-4073). `getFileUrl`, `getDownloadUrl` and
  `getFileInfo` resolve like the auth, AI and TUS requests: `NUXT_PUBLIC_API_URL` + path, or `/api`
  behind the dev proxy. Before, they were paths on the app origin and reached the API only behind a
  same-origin proxy. `tus.resolveAgainstApi: false` keeps them relative; an absolute file base is
  used as it is. The two link helpers return the URL the browser uses, during SSR too, so the
  server-only `NUXT_API_URL` never ends up in the HTML.
- **File links point at `GET /files/id/:id`** (DEV-4073), the nest-server route (since 11.8.0) that
  serves a file by its id. The old targets never worked against nest-server: `/files/<id>` is read
  as a file name and answers 404, and `/files/download/<id>` does not exist.
  `getDownloadUrl(id, filename)` returns the same URL and ignores `filename`; nest-server names the
  download after the stored file.

### Changed

- **The version scheme is written down**: README "Versioning", CLAUDE.md and
  `.claude/rules/versioning.md`.

## [1.28.0] - 2026-11-07

Fix release. No breaking changes: no option, runtime config or environment variable changed, and
nothing a project can import was removed. One step for npm-mode projects that use the `LtTransition*`
components: add the `@source` line below to the stylesheet that imports Tailwind.

### Fixed

- **One authenticated fetch for every caller** (DEV-4074). `useLtAuth().fetchWithAuth` and
  `ltAuthFetch` / `createLtAuthFetch` are now one implementation. A 401 while signed in fetches a
  JWT once and retries once, in cookie mode (the switch to JWT) and in JWT mode (an expired bearer:
  15 minutes against a 7-day session). `ltAuthFetch` used to fail on an expired JWT. Parallel 401s
  share one `GET <basePath>/token`. A 401 the bearer did not cause is never retried in JWT mode:
  Better-Auth's own routes for `ltAuthFetch` (a wrong password or 2FA code is not sent twice), the
  cookie-bound passkey, 2FA and `/get-session` paths for `fetchWithAuth`.
- **The JWT comes from `auth.basePath`** (DEV-4074). `ltAuthFetch`, `createLtAuthFetch()` and
  `attemptLtJwtSwitch()` read it from the runtime config; they fetched it from `/iam` whatever the
  project configured.
- **`LtTransitionFade` and `LtTransitionFadeScale` honour their duration props under Tailwind 4**
  (DEV-4071). The classes used the v3 syntax `duration-[--start-duration]`, which Tailwind 4
  compiles to an invalid declaration, so every transition ran in 0 s. They now use
  `duration-(--start-duration)`.
- **Error translations no longer hold back the client start** (DEV-4078). The plugin awaited
  `GET /i18n/errors/<locale>` before the app mounted, and every server-rendered message caused a
  hydration mismatch. It now loads after the mount; until then `translateError` returns the
  developer message, and templates switch to the translation when it arrives. Loads are shared per
  locale, so `await loadTranslations()` waits for a request in flight instead of returning early, and
  a load for another locale is no longer swallowed by one in flight. `isLoading` is shared by every
  instance.
- **Locale files** (DEV-4069): `lt.auth.passkeyAlreadyRegistered` added to `de.json` and `en.json`;
  the unused keys `lt.auth.loggingOut`, `lt.auth.sessionExpired` and `lt.error.loadFailed` removed;
  the German fallback texts match the locale files.
- **The vendored entry `app/core/index.ts`** (copied from `src/index.ts` by the lt CLI) re-exports
  every composable, `/lib` helper and utility (DEV-4079). It had stopped at 1.7.1 and missed
  `useLtAiSettings`, `useLtAiStatus` and `useLtOfflineSync`.
- **CLAUDE.md shows the `/testing` exports that exist** (DEV-4080). Its example imported
  `createTestUser` and `loginTestUser`, which were never exported.

### Added

- **Optional peer dependencies `@nuxt/ui >=3.0.0` and `tailwindcss >=4.0.0`** (DEV-4079). Both
  were used without being declared: `@nuxt/ui` for toasts, Tailwind for the transition classes.
- **README: the `@source` line npm-mode projects need for the transition classes** (DEV-4071):
  `@source '../../../node_modules/@lenne.tech/nuxt-extensions/dist/runtime';` in
  `app/assets/css/tailwind.css`. Nuxt UI only scans the app's own directories.
- **README: "Error Translation"**, including the opt-in for translating messages during SSR
  (DEV-4078), and **"Server-side rendering: backend calls are anonymous"** (DEV-4077).

### Changed

- **`auth.enabled` is documented as what it is** (DEV-4075): it only switches the 401 interceptor
  (the same as `auth.interceptor.enabled`); the auth composables stay available. The development
  log reads `authInterceptor: on/off`.

### Deprecated

- **`LtAuthResponse`** (DEV-4079). No function returns or accepts it. Removed in a later release.

### Removed

- **`resetLtAuthClient()`** (DEV-4079). No entry point exported it and it was not auto-imported;
  `resetLtAuthClientSingleton()` from `/lib` does the same.
- **The second declaration of `LtErrorTranslationModuleOptions`** in `types/error.ts` (DEV-4079).
  The type is still exported, from `types/module.ts`.

## [1.27.0] - 2026-11-06

Feature release for `@lenne.tech/nest-server` 12.7.0, which lists disabled AI prompts on request
(DEV-4126). Additive only: `load()` without options behaves as before, and an older API ignores the
new parameter. No option, runtime config, environment variable or peer range changed.

### Added

- **`useLtAiPrompts().load({ includeDisabled: true })`** also lists disabled prompts
  (`GET /ai/prompts?includeDisabled=true`). A prompt saved with "enabled" switched off disappeared
  from the management list, so it could be neither switched on again nor deleted. `load()` without
  options keeps listing active prompts only, which is what a chat picker offers.
- **The reload after `create`, `update` and `remove` uses the options of the last `load()`**, so a
  prompt saved as disabled stays in a management list. A later `load()` without options goes back
  to active prompts.
- **`LtAiPromptsLoadOptions`** type.

## [1.26.0] - 2026-11-06

Security release (DEV-4082). Better-Auth's session token could end up in the readable `lt-jwt-token`
cookie, where any script on the page could take it. **The bump alone closes the leak in a copied
`2fa.vue`**: after the update such a page signs in on the cookie session, and nothing readable holds
the token any more. Contains breaking changes; the major digit tracks Nuxt, so they ship as a minor.
See `migration-guides/1.25.x-to-1.26.0.md`.

### Breaking

- **`LtPasskeyAuthResult` has no `session` any more.** It carried the session token.
  `authenticateWithPasskey()` returns `{ success, error?, user? }`.
- **`useLtAuth().twoFactor` is typed and always present** (was `unknown`).
- **A value that is not a JWT is refused** by `jwtToken`, `setLtJwtToken()`, `switchToJwtMode()`,
  `attemptLtJwtSwitch()` and `signIn` / `signUp`. Test fixtures need JWT-shaped tokens: `'a.b.c'` or
  `'abc'` no longer stick.

### Security

- **`lt-jwt-token` holds a JWT or nothing.** Better-Auth answers `two-factor/verify-totp` and
  `verify-backup-code` with `{ token, user }`, and `passkey/verify-authentication` with
  `{ session, user }`. The token is the session token, the value the API keeps in the httpOnly
  `iam.session_token` cookie, and nest-server forwards these routes unchanged. A 2FA page that
  stored it as the "JWT" (the nuxt-base-starter `2fa.vue` did) made it readable by every script, for
  the session's whole lifetime. `isLtJwtShaped()` (new in `/lib`, the same test as nest-server's
  `isJwtShaped`) now guards every write and read.
- **Leaked values are deleted.** A value in `lt-jwt-token` that is not a JWT is removed on start
  (`useLtAuth()`) and on read (`getLtJwtToken()`), together with the JWT mode it came with.
- **`useLtAuthClient().twoFactor.verifyTotp()` / `verifyBackupCode()` drop the session token from the
  answer**, so a copied `2fa.vue` takes its cookie branch.
- **`setUser(user, 'jwt')` without a stored JWT signs in on the cookie session** and fetches the JWT
  from `/iam/token`.
- **`authenticateWithPasskey()` never stores the session token**, and reads a missing user through
  the cookie session.

### Added

- **`useLtAuth().twoFactor.verifyTotp()` / `verifyBackupCode()`** finish a sign-in that stopped at
  the second factor: the user on the cookie session, the JWT from `/iam/token`. Only a JWT a server
  already put into the answer (JWT mode, `cookies: false`) is taken as it is.
- **`isLtJwtShaped(value)`** in `@lenne.tech/nuxt-extensions/lib`.

### Fixed

- **README sign-in example**: it reads `requiresTwoFactor` from `result.data`, where nest-server puts
  it for an account with 2FA. New section "Two-factor sign-in, and what `lt-jwt-token` may hold".
- **CLAUDE.md**: the rules for `lt-jwt-token` and the 2FA helpers.

### Changed (repository only, not part of the published package)

- **The pre-commit hook commits what was staged, and nothing else** (DEV-4043).
  `scripts/format-staged.mjs` formats the staged content of each file under `src/` and writes it
  back to the index. It runs no `git add`, stash or reset, so another session's edits in a shared
  checkout stay out of the commit.
- **`check:vendored-core`** (DEV-4041) lints `src/` the way nuxt-base-starter lints it once it is
  vendored into `app/core/`, with the template's current `.oxlintrc.json` and `--deny-warnings`. It
  runs in `check`, and blocking in `build.yml`.
- **`check:template-pins`** (DEV-4042) fails when `lt fullstack init` would raise a version in
  nuxt-base-template, using the CLI's rule. Shared tools are raised in the template first;
  `scripts/template-pins-pending.json` allows one version per package until the starter release that
  brings the template along. It runs in `check`, and blocking in `build.yml`; `semver` is a new
  devDependency.

## [1.25.0] - 2026-11-05

Feature release for `@lenne.tech/nest-server` 12.4.0, which closes the first-admin setup over HTTP on
deployed stages. Additive only: against an older API everything behaves as before. No option, runtime
config, environment variable or peer range changed.

### Added

- **`useSystemSetup()` reports whether the API accepts the setup over HTTP.** `httpInitEnabled` and
  `httpInitTokenRequired` (`ComputedRef<boolean | null>`, `null` until the status was read) come from
  `GET /system-setup/status`. nest-server 12.4.0 opens `POST /system-setup/init` only in `local`, `ci` and
  `e2e`, unless the deployment releases it (`systemSetup.httpInit`), optionally behind a setup token;
  otherwise the first admin comes from the configuration (`systemSetup.initialAdmin`). An API before
  12.4.0 sends neither field and reads as released without a token.
- **`initSetup({ …, token })` sends a setup token** as the `X-System-Setup-Token` header. It is not
  hashed (the server compares it as given), never goes in the body, and surrounding whitespace is
  dropped; a blank token sends no header.
- **After a 403 `initSetup()` re-reads the status** before rethrowing the original error, so a page whose
  API was restarted with another configuration switches to the notice (`LTNS_0053`) or the token field
  (`LTNS_0054`) without a reload.

### Changed

- **The `lt-system-setup` middleware no longer redirects to the setup page while `httpInitEnabled` is
  `false`.** On such a deployment every visitor was held on a page whose only action failed with 403,
  and the login was out of reach. The setup page stays reachable and is expected to show a notice
  instead of the form (see README, "First Admin Setup").

### Setup page in your project

- **Starter-based projects:** take over the starter's updated `app/pages/auth/setup.vue` (notice
  instead of form, token field) once it is released.
- **Your own setup page:** show a notice when `httpInitEnabled === false`, a token field when
  `httpInitTokenRequired === true`, and pass the error itself to `translateError(error)` — the
  `#LTNS_` code is in the response body, `error.message` holds only the transport line.

### Changed (repository only, not part of the published package)

- `test/audit-report.test.ts`: the test that spawns a real `pnpm config get registry` has its own 30 s
  budget; on a heavily loaded machine it outlasted vitest's default 5 s and failed `check`.

## [1.24.1] - 2026-11-05

Patch release for vendored projects. No API, option or behaviour changed; npm-mode projects only
bump the version.

### Fixed

- **Vendored projects: `lint` reported three warnings in `app/core/runtime/lib/sync-hints.ts`.**
  nuxt-base-starter lints the vendored core with oxlint's `unicorn` plugin, which this repository did not
  run, and `unicorn(no-useless-spread)` flagged the subscriber snapshot `[...hub.subscribers]`. The
  snapshot stays, written as `Array.from(...)`: a subscriber that joins while a stop is delivered must not
  receive the stop of a stream it never had. Do not follow the rule's own hint and iterate the Set
  directly; that reintroduces exactly this.

### Vendored projects

- Update the core (`/lt-dev:frontend:update-nuxt-extensions-core`). If you silenced the three warnings
  locally (a patch, a lint override, a note in `app/core/VENDOR.md`), remove it.

### Changed (repository only, not part of the published package)

- `.oxlintrc.json` runs every plugin nuxt-base-starter may apply to `app/core/**` (`typescript`, `vue`,
  `unicorn`, `import`), and `lint` / `lint:fix` run with `--deny-warnings`, so a warning a generated
  project would see fails `check` here first. `test/vendored-core.test.ts` holds both, and
  `test/sync-hints.test.ts` pins the snapshot.

## [1.24.0] - 2026-11-05

Feature release: an opt-in security.txt. Nothing changes for a project that does not enable it, except
that vendored projects delete one file (see below). No peer range changed.

### Added

- **`ltExtensions.securityTxt`: an opt-in security.txt (RFC 9116)** at `/.well-known/security.txt`,
  ported from the lenne.Tech website. Off by default. Once enabled, the contact defaults to
  `mailto:security@lenne.tech`; set your own for a customer project that wants reports itself, as a
  `mailto:`, `https://` or `tel:` URI. Anything else counts as no contact, and the route answers 404.
  `Expires` is computed per request, so the file does not run out between deployments. `Canonical`
  names `NUXT_PUBLIC_SITE_URL` plus the requested host if it is listed in `hosts`, and the module
  declares `public.siteUrl` while the option is on. GET and HEAD answer `text/plain` with `no-store`.
  Every value except `enabled` can be overridden per stage via `NUXT_LT_EXTENSIONS_SECURITY_TXT_*`.
  The route is excluded from prerendering; `nuxt generate` has no server to answer it and warns.

### Vendored projects

- Delete `app/core/runtime/server/tsconfig.json` when updating the core. The file is gone upstream.
  Left in place, its `extends` points at nothing, and now that the folder holds `.ts` files
  `oxlint --type-aware` stops with `Invalid tsconfig`, so `check` fails.

### Changed (repository only, not part of the published package)

- The Nitro code is typechecked through a root `tsconfig.server.json` (`test:types`).
- `test/vendored-core.test.ts` keeps tsconfigs out of `src/runtime`, and `test/public-exports.test.ts`
  keeps the `nuxt/schema` blocks on `PublicRuntimeConfig` alone. Both guard vendor mode, which no gate
  in this repository runs.

## [1.23.0] - 2026-11-04

Security and feature release. The `better-auth` peer floor moves to 1.7.16, in lock-step with
`@lenne.tech/nest-server` 12.3.1, and `useLtAiStatus()` is new. Install-level breaking only: a project
resolving better-auth 1.7.12 to 1.7.15 gets a peer conflict. No API of this module changed. Migration
guide: `migration-guides/1.22.x-to-1.23.0.md`.

### Security

- `better-auth` and `@better-auth/passkey` peer range `>=1.7.12 <1.8.0` → `>=1.7.16 <1.8.0`,
  byte-identical to nest-server 12.3.1. better-auth 1.7.16 closes twelve better-auth advisories
  published 2026-11-03 (among them an unverified provider email treated as verified, revoked sessions
  staying valid with the cookie cache, email-change links staying valid, passkey origin and user
  verification not enforced) and pins better-call 1.4.5 (GHSA-23w8-wx9r-vm57, a second layer, not
  reachable through better-auth's per-request router). The flaws are in the server end; the floor
  moves here because both frameworks declare the same range. Projects made from nest-server-starter
  also pin `@better-auth/core` 1.7.16 (see the migration guide).
- Taken the same day: `minimumReleaseAgeExclude` names the ten exact versions (better-auth 1.7.16 and
  its packages, better-call 1.4.5), all with SLSA provenance. Inert from 2026-11-04 21:24 UTC; removed
  with the next maintenance.

### Added

- `useLtAiStatus()`: whether the API's AI module is on, from the public `GET /ai/status` of
  nest-server >= 12.3.1 (200 `{ mcp }` while on, 404 while off). Computed `enabled`, `mcp`, `loaded`,
  `error`; `load({ force? })`, which never throws. The state is shared (`useState`), travels from SSR
  to the client, and concurrent callers share one request, so layout, middleware and pages cause one
  request per app start. Sent without credentials, 5 s timeout. Fails closed: a 404 means "off"
  without `error`; a network error, a timeout, any other status or a malformed body leaves `enabled`
  false and sets a fixed `error` text (never the thrown message, which can carry the private API
  URL into the server-rendered page). An older nest-server (12.3.0 and before) has no such endpoint
  and reads as "off". Types `LtAiStatus`, `UseLtAiStatusReturn`. Auto-imported when the AI module is
  enabled.

### Changed

- The passkey stub (used when `@better-auth/passkey` is not installed) mirrors the new error code
  `ORIGIN_NOT_CONFIGURED` of passkey 1.7.16.
- README: the MCP switch example mounts `USwitch` only once `settings` is loaded (reka-ui decides at
  mount whether the switch is controlled).

### Changed (repository only, not part of the published package)

- Test stub `useNuxtApp()` returns the same object until `resetStubReactiveStores()`, as the real
  app does per request.

## [1.22.0] - 2026-11-04

Feature release: `useLtAiSettings()` for the per-user MCP confirmation switch of
`@lenne.tech/nest-server` 12.3.0. No breaking change, no peer range changed; a project that does
not call it gets no new behaviour.

### Added

- `useLtAiSettings()`, the user's own AI settings from `GET/PUT /ai/settings` (nest-server >= 12.3.0).
  Today that is the MCP confirmation switch: whether MCP asks this user before a destructive (or
  configured mutating) tool runs. Read-only refs `settings` (`mcpConfirmation`,
  `mcpConfirmationEnforced`), `loading`, `error`, computed `enforced`; methods `load()` and
  `update(input)`. `update()` adopts the server's answer and throws when refused; a setting the
  server enforces answers 403 `#LTNS_0609`. Types `LtAiSettings`, `LtAiSettingsInput`,
  `UseLtAiSettingsReturn`. Auto-imported when the AI module is enabled. README: "MCP confirmation
  switch".

### Changed (repository only, not part of the published package)

- Dev dependencies: `nuxt` and `@nuxt/schema` 4.6.4 (also the playground), `vitest` and
  `@vitest/coverage-v8` 5.1.0. Other lockfile movement is in-range transitive patches;
  `archiver-utils` and `lodash` left the dev tree (nitropack 2.13.6 uses archiver 8), so the
  `archiver-utils>glob` override is latent now and kept as a guard.
- Held: `better-auth` and `@better-auth/passkey` at 1.7.12. From 1.7.13 on, the passkey plugin
  requires better-auth of at least its own version, which the shared peer floor `>=1.7.12` does not
  guarantee; moving the tested version means raising the floor in this package and in
  `@lenne.tech/nest-server` together. `oxfmt` 0.76.0 and `oxlint` 1.91.0 (younger than pnpm's 24h
  release-age gate); TypeScript 5.9.3 (`@nuxt/module-builder` 1.0.3 still accepts only `^5.9.3`).

## [1.21.0] - 2026-11-03

Feature release: offline sync for the `@lenne.tech/nest-server` sync module. It is opt-in; a
project that leaves `ltExtensions.sync` off gets no new code and no changed behaviour. No breaking
change, no peer range changed.

### Added

- `useLtOfflineSync(model, options?)`, the client of the nest-server sync module (>= 12.2.0,
  protocol in its `docs/offline-sync-protocol.md`). Records of one model live in IndexedDB, local
  changes wait in an outbox and go out with `POST /sync/:model`, `GET /sync/:model` pulls with a
  cursor. Read-only refs: `records`, `pendingCount`, `offline`, `syncing`, `needsLogin`,
  `forbidden`, `conflicts`, `rejected`, `error`, `lastSyncedAt`; methods `create`, `update`,
  `remove`, `get`, `sync`. Options: `auto`, `hints`, `idFormat` (`'objectId'` / `'uuidv7'`),
  `onConflict`, `pageLimit`, `tenantId`. Syncs at start, on `online`, on focus, shortly after a
  local change and on a server hint; backs off on offline, 429, 503 and `retry`. Hints come over
  `GET /sync/hints`, read with `fetch` (works in cookie and JWT mode), one stream per tab and
  tenant. Tabs share changes through `BroadcastChannel`. On the server it returns an inert API.
- The local data belongs to the signed-in user: another user's data (or data without an owner) is
  wiped before anything is shown or pulled, nobody signed in sees nothing, and every write of a
  sync run is checked against the user it started for. Data is kept per model and tenant.
- Module option `ltExtensions.sync: { enabled: false, basePath: '/sync' }`. The composable is
  auto-imported only when enabled.
- `useLtAuth().signOut()` with sync enabled sends the signing-out user's unsent changes (at most
  5 s), signs out, then deletes the local database `lt-offline-sync`. An expired session (401)
  deletes nothing, so the same changes go out after signing in again.
- `@lenne.tech/nuxt-extensions/lib` exports `flushLtSyncBeforeSignOut` and `deleteLtSyncDatabase`
  for a custom sign-out flow, plus `buildLtSyncUrl`, `getLtSyncBasePath`, `ltSyncObjectId` and
  `ltSyncUuidV7`.

### Changed (repository only, not part of the published package)

- `check:suppressions` derives an advisory's fix from the npm registry instead of trusting
  `first_patched_version` alone, and reports a fix younger than `minimumReleaseAge` as
  `fix-in-quarantine` instead of failing. It honours `auditConfig.unusableFixConsumers`, counts
  only lockfile edges into affected versions, and matches npm-aliased edges by their target.
- Tests: passkey registration (`excludeCredentials` reaches the authenticator, a duplicate passkey
  ends with the explanatory message and stores nothing, the name reaches the server; DEV-1368),
  plus the five client scenarios of the sync protocol against an in-memory server with
  `fake-indexeddb` 6.2.7 (new dev dependency).
- Dev dependencies: `@types/node` 26.6.6, `vue-tsc` 3.3.14, pnpm 11.28.10 as `packageManager`.
  Other lockfile movement is in-range transitive patches.
- Held: `better-auth` and `@better-auth/passkey` at 1.7.12 (lock-step with
  `@lenne.tech/nest-server`); `vitest` 5.1.0, `nuxt` 4.6.4, `oxfmt` 0.76.0 and `oxlint` 1.91.0
  (younger than pnpm's 24h release-age gate); TypeScript 5.9.3 (`@nuxt/module-builder` 1.0.3 still
  accepts only `^5.9.3`).

### Security (this repository's own install)

- GHSA-3g3m-2fjr-6pw4 (glob) and GHSA-g3hv-75wg-m249 (minimatch) reach this tree only through
  nitropack's build tooling. Scoped overrides lift the glob of `@vercel/nft` and `archiver-utils`
  to 14.0.3 and the minimatch of `readdir-glob` to 11.0.4.
- `@tiptap/core` and `@tiptap/pm` override targets 3.32.0 → 3.32.2, so the override no longer
  holds a second, older copy next to the one `@nuxt/ui` requests.

## [1.20.1] - 2026-10-28

Maintenance release. No API changed. Apart from the version string, the runtime JavaScript in
`dist/` is identical to 1.20.0; only three type declaration files differ (see below).

### Security (consuming projects)

- **Update `nuxt` to 4.6.3 in your project.** It fixes
  [GHSA-9v7c-q64q-vv33](https://github.com/nuxt/nuxt/security/advisories/GHSA-9v7c-q64q-vv33)
  (medium, `nuxt` and `@nuxt/nitro-server` `>=4.6.0 <4.6.3`): dot segments in the request path
  bypass `server/middleware` path checks and server route rules on page routes. `nuxt` is a peer
  of this module, so the version your project resolves is your own. The advisory is published in
  the nuxt repository but not yet in the GitHub Advisory Database, so `pnpm audit` does not flag
  4.6.0 to 4.6.2 yet.

### Changed

- Type declarations, same types as before. `defineNuxtPlugin()`'s inferred return type cannot be
  named in a declaration file under nuxt 4.6.3 (TS2742), so the form-label-association and
  pre-hydration-input plugins now declare it as `Plugin & ObjectPlugin`, exactly as the other
  three plugins have since 1.5.2. `module.d.mts`, generated by `@nuxt/module-builder`, imports
  `NuxtModule` from `nuxt/schema` instead of `@nuxt/schema`; `nuxt/schema` re-exports
  `@nuxt/schema` and resolves through the required `nuxt` peer.

### Changed (repository only, not part of the published package)

- Dev dependencies raised: `nuxt` and `@nuxt/schema` 4.6.3 (the playground follows; the lockfile
  resolves `@nuxt/kit` 4.6.3, the declared range stays `^4.0.0`), `oxlint` 1.90.0, `oxfmt` 0.75.0
  (no reformatting), pnpm 11.28.9 as `packageManager`. Other lockfile movement is in-range
  transitive patches.
- Held: TypeScript 5.9.3 (`@nuxt/module-builder` 1.0.3, still the newest, accepts only `^5.9.3`).
  `better-auth` and `@better-auth/passkey` stay at 1.7.12: each passkey release requires
  better-auth at its own version or higher, so passkey 1.7.13+ would reject the published
  `>=1.7.12` floor. Raising the floor is a lock-step change with `@lenne.tech/nest-server`.

### Security (this repository's own install)

- The node-forge suppression (GHSA-86w9-cpqp-85rv) is gone. node-forge 1.4.1 (2026-10-27) lies
  outside the advisory's range and listhen's `^1.4.0` admits it, although the advisory still names
  no patched version. 1.4.2, which fixes a `Buffer`-input regression in 1.4.1's `pem.decode()`,
  was younger than pnpm's 24h release-age gate; listhen passes node-forge strings only, so 1.4.1 is
  unaffected.
- GHSA-gcqx-w48m-w2h4 (low, deepmerge `<=4.3.1`, prototype poisoning in `mergeObject()`) is
  suppressed with a written justification. No patched release exists (latest 4.3.1, no fixed
  version in the advisory), and `@rollup/plugin-node-resolve` 16.0.3, the only consumer, still
  requires `^4.2.2`. It calls deepmerge once, at module load, over its own static defaults, so no
  outside object reaches the vulnerable path, and the published package never contains it.
- `postcss` override target 8.5.31 → 8.5.32. nuxt 4.6.3's `@nuxt/vite-builder` requests
  `^8.5.31`, so the old target held a second copy for autoprefixer's peer. The other overrides
  were re-verified with fresh resolves; `fontless>esbuild` is still load-bearing, the rest stay as
  guards.

## [1.20.0] - 2026-10-27

The better-auth peer range moves to 1.7.12, in lock-step with `@lenne.tech/nest-server` 12.0.0,
and the Playwright helper `waitForElement()` no longer hangs on a cancelled animation. **This minor
contains a breaking change** at install level (the narrowed peer range); the major digit tracks
Nuxt, so it stays at 1. Migration guide: [1.19.x → 1.20.0](migration-guides/1.19.x-to-1.20.0.md).

### Breaking

- **better-auth `>=1.7.12 <1.8.0`** (was `>=1.7.7 <1.8.0`), for both `better-auth` and
  `@better-auth/passkey`. better-auth 1.7.12 verifies JWTs with the algorithm of the stored key
  instead of the one the token header names
  ([better-auth#11925](https://github.com/better-auth/better-auth/pull/11925)). That runs in the
  API, but the range stays byte-identical to nest-server's, so the two ends cannot resolve
  different versions. No advisory was published for it, so `pnpm audit` does not flag older
  versions. `@better-auth/passkey@1.7.12` requires `better-auth ^1.7.12` itself.

  **Action required:** pin `better-auth` and `@better-auth/passkey` to `1.7.12` (in a monorepo,
  in the workspace `overrides`) and update `@lenne.tech/nest-server` to 12.0.0. A project still
  resolving 1.7.7 to 1.7.11 gets a peer conflict from this release.

### Fixed

- **`waitForElement()` from `@lenne.tech/nuxt-extensions/testing` hung until the test timed out
  when an animation was cancelled.** With `stable: true`, the default, it waited on
  `Promise.all()` over every animation's `finished` promise. That promise rejects with an
  `AbortError` when an animation is cancelled instead of finishing, for example a transition
  interrupted by a class change or an element hidden mid-animation, and the wait then never
  resolved. Measured in Chrome 158. It now uses `Promise.allSettled()`: a cancelled animation counts
  as done, a running one is still waited for.
- **An error inside the auth interceptor's 401 handling surfaced as an unhandled promise
  rejection** (`Uncaught (in promise)`, no context), because both callers fire and forget it. It is
  now caught and logged as `[LtAuth Interceptor] Handling a 401 failed:` with the error. The
  handling itself is unchanged.

### Changed (repository only, not part of the published package)

- Type-aware lint, as in nest-server: `oxlint --type-aware` with the `oxlint-tsgolint` 7.0.2005
  devDependency, and `typescript/no-floating-promises` as an error. It found the `waitForElement`
  hang above. It reads `.ts` files only, so a floating promise in a `.vue` SFC goes unreported; the
  five `.vue` files here (transition components) contain none. The other places it reported are deliberate fire-and-forget and are now written
  `void promise`. Three rules that `--type-aware` also turns on only flagged deliberate idioms here
  (5 findings, none a defect) and are off, with the reason in `.oxlintrc.json`.
  The lint now reads `.nuxt/tsconfig.json`, so it runs after `dev:prepare` everywhere: in `check`,
  `check:fix`, `check:naf` and `release`, in the build, publish and Windows workflows, and in the
  pre-commit hook, which runs `dev:prepare` first when `.nuxt` is missing. Without it the lint stops
  with `tsconfig-error` on a fresh checkout.
- New `test/playwright-wait-for-element.test.ts`: a cancelled animation returns, a running one is
  still waited for, `stable: false` skips the wait.
- `test/peer-dependency-ranges.test.ts` fails if either peer floor admits a better-auth below
  1.7.12, next to the existing GHSA-965c-763c-88jm guard.
- New `test/git-hooks-wiring.test.ts` pins the `prepare` script that points git at `.githooks`.
  Nothing else noticed when that line went missing: install, check, CI and the build stayed green.
- Dev dependencies raised: `better-auth` and `@better-auth/passkey` 1.7.12, `nuxt` and
  `@nuxt/schema` 4.6.2 (the playground follows; the lockfile resolves `@nuxt/kit` 4.6.2, the
  declared range stays `^4.0.0`), `@nuxt/ui` 4.12.0 with the `reka-ui` 2.11.0 it pins, `vitest` and
  `@vitest/coverage-v8` 5.0.5, `@vue/server-renderer` 3.5.44, `@playwright/test` 1.64.1, `oxlint`
  1.89.0, `oxfmt` 0.74.0 (no reformatting). The lockfile was re-resolved from scratch.
- `happy-dom` 20.14.6 → 21.0.4, a major. It closes
  [GHSA-834v-8h66-3h79](https://github.com/advisories/GHSA-834v-8h66-3h79) (high, host code
  execution through an unsanitized ESM import alias, `>=17.0.0 <=21.0.3`), which has no 20.x fix.
  21.0 stops loading CSS files and iframes by default; no test here depends on either.
- `test/upstream-dom-contract.test.ts` follows @nuxt/ui 4.12.0. Its `FormField` gives the label an
  `id` (`${ariaId}-label`) in front of `:for`, which broke the order-sensitive `<Label\s+:for`
  pattern while the contract was unchanged. The pattern now matches anywhere in the tag. A new
  test pins that UListbox names its content by that label id, and another runs a real SSR +
  hydrate with diverging ids: the label's `for` and `id` and ListboxContent's `aria-labelledby`
  keep the server value, a compiled `<input :id>` is patched. So the new label/listbox pair agrees
  by itself, and the plugin's premise is measured rather than asserted. The form-label plugin
  needed no change.
- Held: TypeScript 5.9.3. `@nuxt/module-builder` 1.0.3 (still the newest) accepts only `^5.9.3`.

### Security (this repository's own install)

- The audit suppression for GHSA-vfj7-8cjw-p6xm (braces) is gone: GitHub withdrew the advisory on
  2026-10-23. The node-forge suppression (GHSA-86w9-cpqp-85rv) was re-verified and stays; there is
  still no patched release.
- Overrides re-verified with two fresh resolves, with and without the block:
  - `simple-git@<4.0.1` and its patch (`patches/simple-git@4.0.2.patch`) are removed. simple-git
    left the tree: `@nuxt/devtools` 3.4.3+ no longer depends on it, and nuxt 4.6.2 requests
    `^3.4.3`. A project that carries the same override and still resolves `@nuxt/devtools` 3.4.2
    needs both until it moves to nuxt 4.6.2.
  - `minimatch@>=5.0.0 <10.2.6` is removed. It lifted minimatch 5.x/9.x consumers across majors
    onto 10.x, because only brace-expansion 5.x used to carry the fix for GHSA-mh99-v99m-4gvg. The
    advisory now names a 2.x fix, the existing `brace-expansion` 2.x entry pins 2.1.7, and the tree
    audits clean with readdir-glob on minimatch 5.1.9 and glob on 9.0.9.
  - `postcss` target 8.5.29 → 8.5.31 and `@tiptap/core` / `@tiptap/pm` targets 3.31.4 → 3.32.0.
    Both old targets had become downgrade locks that held a second, older copy next to the version
    nuxt 4.6.2 (`postcss ^8.5.30`) and @nuxt/ui 4.12.0 (`@tiptap/* ^3.31.4`) request.
  - `fontless>esbuild` is still load-bearing (without it esbuild 0.27.7 and GHSA-g7r4-m6w7-qqqr
    return). The other entries are latent: a resolve without them picks the same versions. They
    stay as guards against a parent requesting into their windows again.
- `minimumReleaseAgeExclude` is gone. Its entries were kept for a 7-day gate that
  nuxt-base-starter and lt-monorepo were believed to enforce; none of them sets `minimumReleaseAge`, so they run on pnpm's 24h default,
  and every remaining entry was past it.

## [1.19.1] - 2026-10-20

### Fixed

- **The first request after the JWT expired failed with 401.** Every login switches to JWT mode,
  and from then on `fetchWithAuth` sends only the bearer. Better Auth's JWT expires after 15
  minutes, the session behind it after 7 days, and nothing refreshes the token while the user
  works. So after 15 minutes the next request failed, a save included. The auth interceptor
  (1.11.2) kept the user signed in and minted a new token, but the failed request itself was
  lost. Measured against nest-server: after expiry, a bearer-only request answers 401, while
  `/iam/token` with the session cookie answers 200. `fetchWithAuth` now mints a fresh token from
  the session cookie on a 401 in JWT mode and retries the request once. Parallel 401s share one
  `/token` call. A 401 that survives the fresh token is returned as it is (a permission error, not
  a stale bearer). If no token can be minted, the original 401 goes to the interceptor as before.
  This holds across components: every `useLtAuth()` instance in the burst retries with the fresh
  token, not only the one that minted it. Nuxt gives each `useCookie()` call its own ref and
  brings the others up to date only later, so the shared refresh hands out the token itself.
  Known limit on the backend side: nest-server 11.10.3 up to and including 11.43.0 rejects every
  bearer JWT once `BASE_URL` is set (issuer mismatch), the freshly minted one included, so the
  retry cannot help there. Use JWT mode with `@lenne.tech/nest-server` 11.43.1 or later.
- **A server without an API URL died of out-of-memory on its first request.** With the system
  setup enabled and neither `NUXT_API_URL` nor `NUXT_PUBLIC_API_URL` set, `checkSetupStatus()`
  fetched the bare path `/system-setup/status` during SSR. On the server that request goes to
  Nitro itself, which renders it as a page, runs the setup middleware again, and fetches again
  without end. During SSR the check now skips the fetch when no API URL is configured, logs the
  known missing-URL warning once, and leaves the status to the client. Setting the API URL is
  still required for SSR to reach the backend.

## [1.19.0] - 2026-10-12

TUS uploads work end to end: the upload reaches the API, the stored file's id is available after
the upload, and uploads start in `nuxt dev`. **This minor contains a breaking change** for two
setups (see below); the major digit tracks Nuxt, so it stays at 1. Migration guide:
[1.18.x → 1.19.0](migration-guides/1.18.x-to-1.19.0.md).

### Breaking

- **A relative TUS endpoint is now a path on the API, not on the app.** It is resolved like the
  auth and AI requests: `NUXT_PUBLIC_API_URL` + path, or `/api` + path while the dev proxy is on.
  Before, it went to the app origin, where nothing serves TUS, so the upload answered 404 unless
  the project had put its own proxy in front. Absolute endpoints are never rewritten.

  **Action:** set `ltExtensions.tus.defaultEndpoint: '/tus'` (nest-server's TUS path). Projects
  that route uploads through their own same-origin proxy set
  `ltExtensions.tus.resolveAgainstApi: false`; an endpoint that carries the dev-proxy prefix
  itself (`'/api/files/upload'`) drops it.

### Added

- `ltExtensions.tus.resolveAgainstApi` (default `true`) switches the endpoint resolution above.
- `LtUploadItem.fileId`: the id of the stored file, from the `X-File-Id` header nest-server
  11.42.13+ sends on the response that completes the upload. Use it for file links instead of the
  last segment of `url` — that is the TUS upload id, and `/files/id/<it>` answers 404. It is read in
  `onAfterResponse`, so it works across the whole `tus-js-client >=4.0.0` range (4.0 and 4.1 call
  `onSuccess` without a payload), and it is set before `onSuccess` fires. Undefined against an
  older nest-server.

### Fixed

- **`useLtTusUpload({ endpoint: undefined })` started no upload.** Options were spread over the
  defaults as they came, so a key that was present but `undefined` — what a component forwards for
  an unset prop, e.g. the starter's `TusFileUpload.vue` — erased the default endpoint, and
  tus-js-client refused to start ("tus: neither an endpoint or an upload URL is provided").
  `autoStart: undefined` turned auto-start off the same way. `undefined` options now fall back to
  the defaults.
- **Uploads failed in `nuxt dev` with "tus-js-client is not installed".** The module puts
  tus-js-client into `build.transpile`, so Nuxt excludes it from Vite's dependency pre-bundling,
  and its CommonJS dependency `url-parse` reached the browser unbundled ("does not provide an
  export named 'default'"). The module now adds `tus-js-client > url-parse` to
  `vite.optimizeDeps.include` when tus-js-client is installed. Production builds were not
  affected.
- **`useLtFile()` file URLs followed the TUS endpoint.** The base was derived by cutting `/upload`
  out of `tus.defaultEndpoint`, so `'/tus'` pointed every file URL at `/tus/<id>`. The base is now
  only derived from an endpoint ending in `/upload` (unchanged for `'/files/upload'`); any other
  endpoint leaves it at `/files`.

### Changed (repository only, not part of the published package)

- New tests: `test/use-lt-tus-upload.test.ts` (option defaults, endpoint resolution incl. proxy
  mode, `fileId` with and without an `onSuccess` payload), `test/use-lt-file.test.ts`,
  `test/tus-module-options.test.ts` (the switch reaches the runtime config), and
  `test/tus-optimize-deps.test.ts`, which derives the required nested includes from the installed
  tus-js-client's browser build, so an upgrade that brings a new CommonJS dependency fails there
  instead of in a consumer's dev server.
- Dev dependencies refreshed: `nuxt` and `@nuxt/schema` 4.6.1 (the playground follows), `vue-tsc`
  3.3.13, `happy-dom` 20.14.6, `@types/node` 26.6.5. The runtime dependency `@nuxt/kit` keeps its
  `^4.0.0` range. Transitive packages re-resolved within their ranges (vite 8.3.4, rollup 4.64.5,
  `@vitejs/plugin-vue` 6.0.10, among others).
- Override targets raised: `shell-quote` 1.12.0, `postcss` 8.5.29 (nuxt 4.6.1 requires it; a lower
  target would split postcss into two copies), `nanoid` 3.3.20. `postcss` 8.5.29 and `nanoid`
  3.3.20 sit in `minimumReleaseAgeExclude` until they clear the 7-day gate.
- Held, with the reasons unchanged: better-auth 1.7.7 and its peer range (lock-step with
  nest-server, which also stays on 1.7.7), TypeScript 5.9.3, reka-ui 2.10.5. The two audit
  suppressions were re-verified; neither package has a patched release yet.

## [1.18.6] - 2026-10-09

Maintenance release: the repository's toolchain moves to pnpm 11.28.5, in step with
nuxt-base-starter and lt-monorepo. No API or code changes, nothing to do in consuming projects.

### Changed (repository only, not part of the published package)

- `packageManager` is `pnpm@11.28.5` (was 11.14.0), the same pin and checksum as
  nuxt-base-starter 2.31.4 and lt-monorepo. `engines.pnpm` stays `^11.0.0`; pnpm 12 is not
  supported yet. The CI workflows read the version from `packageManager`, so nothing else moves.
  A consuming project's package manager is not affected: pnpm and corepack only read
  `packageManager` from the project's own root manifest.
- `test/package-manager-pin.test.ts` asks the freshly provisioned pnpm for its version from
  inside its install prefix. Asked from the repository, pnpm 11 switches to the version this
  repository pins and reports that one, so in CI the check passed even for a wrongly
  provisioned pnpm.
- Dev dependencies refreshed: `@playwright/test` 1.64.0. The playground's `nuxt` follows the root
  to 4.6.0 (it was left on 4.5.2 in 1.18.5). Transitive packages re-resolved within their ranges
  (rolldown 1.2.13, rollup 4.64.2, vue-router 5.4.0, @babel/traverse 7.29.10, among others).
- Held, with the reasons unchanged: TypeScript 5.9.3 (vue-tsc and @nuxt/module-builder do not
  support 6 or 7 yet), reka-ui 2.10.5 (pinned by @nuxt/ui 4.11.3), and the `shell-quote`,
  `postcss` and `nanoid` override targets until their newest releases clear the 7-day gate.
  `shell-quote` 1.11.0 already contains the fix for GHSA-pqg4-j6r4-53mv.
- The two audit suppressions (GHSA-86w9-cpqp-85rv in node-forge, GHSA-vfj7-8cjw-p6xm in braces)
  were re-verified: neither package has a patched release yet.

## [1.18.5] - 2026-10-08

Bug-fix release: `showErrorToast()` and the clipboard fallback of `useLtShare()` show a
visible toast again. No API changes.

### Fixed

- **`showErrorToast()` and `useLtShare().share()` never showed a toast.** Both looked Nuxt UI's
  `useToast` up on `nuxtApp` / `globalThis`, where Nuxt UI never puts it (it is an auto-import
  only), so the lookup was always `undefined` and every message went to the console instead:
  `[LtErrorTranslation] …` for errors, `Link copied to clipboard` for the share fallback. A new
  internal helper imports `useToast` from `@nuxt/ui/composables/useToast` directly, so the toast
  lands in the array `<UApp>` / `<UToaster>` renders.

  `@nuxt/ui` stays optional. Without it, the module aliases that specifier onto a no-op stub
  (the same pattern as the `@better-auth/passkey` stub) and both functions keep their console
  fallback, so a project with a different UI layer builds and behaves as before.

  **Action:** none required. If your project worked around the missing toast — calling
  `translateError()` and building its own `useToast().add()` because `showErrorToast()` stayed
  silent — that workaround keeps working, and you can switch back to `showErrorToast()`. Vendored
  cores (`app/core/`) that patched this locally can drop the patch on their next sync.

### Changed (repository only, not part of the published package)

- `test/lt-toast.test.ts` runs against the real Nuxt UI `useToast` and asserts on the toast
  state `<UToaster>` renders. `vitest.config.ts` inlines `@nuxt/ui` so its `#imports` goes
  through the existing stub.
- Dev dependencies refreshed: nuxt and @nuxt/schema 4.6.0, oxlint 1.87.0, oxfmt 0.72.0 (no
  reformatting). The lockfile resolves `@nuxt/kit` 4.6.0; the declared range stays `^4.0.0`.
  TypeScript stays on 5.9.3 (vue-tsc 3.3.12 still loads `typescript/lib/tsc`, which TS 7 no longer
  ships, and @nuxt/module-builder 1.0.3 accepts only `^5.9.3`); reka-ui stays on the 2.10.5 that
  @nuxt/ui 4.11.3 pins.
- The `@tiptap/core` / `@tiptap/pm` override targets move to 3.31.4 now that it has cleared the
  release-age gate, and the expired `source-map-js@1.2.2` entry leaves `minimumReleaseAgeExclude`.

### Security (this repository's own install)

- GHSA-pqg4-j6r4-53mv (critical, shell-quote `quote()` command injection, `>=1.8.4 <1.11.0`,
  via `nuxt` > `@nuxt/devtools` > `launch-editor`, dev tree only): the existing
  `shell-quote@<1.9.0` override pinned 1.10.0, which the new advisory covers, so `pnpm audit`
  went red. The override is now `shell-quote@<1.11.0` → 1.11.0, the first patched release. The
  published package never reaches shell-quote. The same override block is mirrored into
  nuxt-base-starter and lt-monorepo.

## [1.18.4] - 2026-10-03

Security release: the better-auth peer range moves to 1.7.7, in lock-step with
`@lenne.tech/nest-server`. No code changed.

### Security

- **better-auth `>=1.7.7 <1.8.0`** (was `>=1.7.1 <1.8.0`), for both `better-auth` and
  `@better-auth/passkey`. better-auth below 1.7.7 is affected by
  [GHSA-965c-763c-88jm](https://github.com/better-auth/better-auth/security/advisories/GHSA-965c-763c-88jm)
  (critical): the OAuth state can be used as a magic link to sign in as another user. The flaw is
  in the server end, which this module never runs, but the range stays byte-identical to
  nest-server's so the two ends cannot resolve different versions. `@better-auth/passkey@1.7.7`
  itself requires `better-auth ^1.7.7`, so the floor could not stay lower anyway.

  **Action required:** pin `better-auth` and `@better-auth/passkey` to `1.7.7` (in a monorepo,
  in the workspace `overrides`) and update `@lenne.tech/nest-server` to 11.41.8, which declares the same
  range. The API is what is vulnerable; updating only the app closes nothing. A project still
  resolving 1.7.1 to 1.7.6 gets a peer-dependency warning from this release.

  As of this release the advisory is listed only on better-auth's repository, not yet in the
  global GitHub Advisory Database, so `pnpm audit` does not report it yet. Do not read a clean
  audit as "not affected".

### Changed (repository only, not part of the published package)

- `test/peer-dependency-ranges.test.ts` fails if either peer floor admits a version affected by
  GHSA-965c-763c-88jm again.
- Dev dependencies refreshed: vitest and @vitest/coverage-v8 4.1.11 → 5.0.3 (better-auth 1.7.7
  accepts vitest 5 as a peer; no test or config change needed), @nuxt/ui 4.11.3 with the reka-ui
  2.10.5 it pins, oxlint 1.86.0, oxfmt 0.71.0, vue-tsc 3.3.12, @types/node 26.6.4. TypeScript stays
  on 5.9.3: vue-tsc and @nuxt/module-builder do not support 6 or 7 yet.
- The two `brace-expansion` override keys now cover the three advisories published on 2026-09-29
  (`<2.1.7`, `<5.0.12`). The targets were already the fixed versions, so the resolved tree does
  not change; the wider keys stop a 2.1.4 to 2.1.6 or 5.0.9 to 5.0.11 copy from slipping past.

### Security (this repository's own install)

- GHSA-vfj7-8cjw-p6xm (high, braces `<=3.0.3`, stack exhaustion through deeply nested patterns,
  via `nitropack` > `globby` > `micromatch` in the Nuxt build tooling) is suppressed with a
  written justification. No patched release exists: 3.0.3 is the newest version and GitHub lists
  no patched version. The published package never reaches braces, and nitropack only globs with
  patterns from the project's own build configuration. `check:suppressions` reports when a fix
  ships. Apps built on Nuxt carry the same path; their own audit decides for them.

## [1.18.3] - 2026-10-02

One fix that reaches consuming apps: the auth interceptor plugin no longer triggers a build
warning. Everything else is repository tooling that does not reach the published package.

### Fixed

- **No more `NUXT_B2007` warning from the auth interceptor.** `auth-interceptor.client.ts`
  exported a bare function, so every app with `auth.interceptor.enabled` saw
  `[NUXT_B2007] Plugin … is not wrapped in defineNuxtPlugin` at build time. It is now wrapped
  like the module's other plugins. Runtime behaviour is unchanged: `defineNuxtPlugin` returns a
  function plugin as is, and registration and order stay the same. Measured on the playground
  build: one warning before, none after.

### Changed (repository only, not part of the published package)

- **Audit suppressions are re-checked on every `check`.** pnpm drops a suppressed advisory from
  `pnpm audit --json` entirely, so nothing ever said when an `auditConfig.ignoreGhsas` entry lost
  its reason. The new `check:suppressions` step looks every entry up in the GitHub Advisory
  Database and the lockfile, and fails once a fix is installable from npm, the advisory is
  withdrawn, or the package no longer resolves to a vulnerable version. A fix that is only
  named, not published, still counts as unfixable. An entry it cannot verify (offline,
  rate-limited) is reported as such, never as verified, and fails CI only when a token is set.
  It also runs, non-blocking, in `build.yml`.
- **The audit-summary test now reads this repository.** It resolved `new URL('..',
  import.meta.url)` under the happy-dom environment to `/dist/module.mjs`, read a file that does
  not exist, and reported zero suppressions whatever the workspace declared.

### Security (this repository's own install)

- GHSA-86w9-cpqp-85rv (high, node-forge `<=1.4.0`, via `listhen` in the Nuxt dev tooling) is
  suppressed with a written justification. No patched release exists: npm names `>=1.4.1`, but
  that version is not on the registry and GitHub lists no patched version. The published package
  never reaches node-forge (`pnpm audit --prod` is clean), and listhen only uses it to generate
  dev-server certificates, never to verify a signature. The entry goes once a fix is published,
  which `check:suppressions` now reports.

## [1.18.2] - 2026-09-27

Two runtime fixes in the auth composables and one in the Playwright test helpers. No API changed
and no configuration was added. Everything else is repository tooling and dev-dependency
maintenance that does not reach the published package.

### Fixed

- **`validateSession()` no longer hangs a server render.** It waited for Better Auth's session atom
  to stop pending, but Better Auth never fetches while `window` is undefined, so on the server the
  wait never ended. A project calling it in `setup`, in a route middleware or inside `useAsyncData`
  blocked its SSR response indefinitely. On the server it now answers from the request's
  `lt-auth-state` cookie without contacting the backend. That answer means "the cookie claims a
  user", never "the session is valid"; the client re-validates on mount. In the browser the wait is
  capped at 10 s, and a timeout falls back to the same cookie answer instead of reporting a
  signed-out user.
- **The auth client resolves `NUXT_API_URL` first during SSR**, the same chain as
  `resolveLtApiBaseUrl()`. A `getSession()` issued during SSR previously went to the public API
  name, which the server cannot always resolve (on Windows, only Chromium resolves `*.localhost`).
- **`gotoAndWaitForHydration` survives a page that navigates away on its own**
  (`@lenne.tech/nuxt-extensions/testing`). After a Playwright `click()`, a hard navigation the page
  starts itself (`reloadNuxtApp()`, `location.href`) cancels a pending `page.goto` in Chromium with
  `net::ERR_ABORTED`. The helper now re-issues the goto, at most three attempts in total and only
  for `net::ERR_ABORTED`; every other error still fails on the first attempt. A client-side
  `navigateTo` never triggered this. Measured with Playwright 1.62.1 and 1.63.0: the bare goto
  failed 3/3, the helper reached its target 5/5 with exactly one retry.

### Changed (repository only, not part of the published package)

- **The `check` script's watchdog only ever signals processes it spawned.** `isKillablePid` rejects
  `undefined`, `0`, `-1`, `1` and Windows' `0` and `4`, for the root and for every pid `pgrep`
  returns. Children are looked up with `execFileSync` instead of a shell string, and every effect
  is injected (`scripts/lib/process-tree.mjs`, ported from lt-monorepo). A new vitest setup file
  fails any unit test that signals a process it did not spawn.
- **oxlint actually loads its config.** `oxlint.json` is now `.oxlintrc.json` (oxlint only
  discovers the dotted name), auto-fix no longer applies `--fix-suggestions` (fixes oxlint itself
  flags as possibly behaviour-changing), and the `eqeqeq` warnings this surfaced in
  `scripts/check.mjs` are fixed without a behaviour change.
- **Windows:** LF line endings are pinned in `.gitattributes`, and a non-blocking Windows workflow
  runs the check chain. It is green now that `scripts/lib/run-command.mjs` spawns `pnpm` and `npm`
  through cross-spawn.
- **Dev dependencies refreshed:** `@nuxt/ui` 4.11.2, `reka-ui` 2.10.4, `@playwright/test` 1.63.0,
  `@types/node` 26.6.3, `@vue/server-renderer` 3.5.43, `happy-dom` 20.14.5, `oxlint` 1.85.0,
  `oxfmt` 0.70.0. The lockfile was re-resolved from scratch. `better-auth` stays on 1.7.1, in
  lock-step with `@lenne.tech/nest-server`.

### Security (this repository's own install)

- devalue 5.9.4 (GHSA-9rgm-9g3h-6x36), svgo 4.1.0 and colord 2.10.0 close the advisories in the
  dev tree. Override ranges that newer advisories had outgrown now cover them: `brace-expansion`
  (GHSA-mh99-v99m-4gvg, GHSA-rgw5-rvv9-x895), `postcss` (GHSA-fxqj-rqcc-2cmp), `nanoid`
  (GHSA-2v37-7h3g-55p8) and `@tiptap/core` / `@tiptap/pm` (GHSA-j95f-988m-3j2f, high). Overrides
  apply only to this repository's install and do not propagate to consuming projects.

## [1.18.1] - 2026-09-04

Repository tooling only — **no consumer-facing change**. The published package is
byte-identical to 1.18.0 apart from this version number; nothing under `dist/` moved. Update
only if you want the tag; there is nothing to do in your project.

### Fixed

- **The `check` script no longer reports "clean" for an audit that never ran.** `scripts/check.mjs`
  gates every release of this package on `pnpm audit`, and three separate ways existed for it to
  print a green tick having verified nothing:

  - **A dead registry looks exactly like a clean tree.** With the advisory service unreachable,
    `pnpm audit` exits `0` and emits a complete, well-formed report with every count at zero and no
    error envelope — byte-identical to a genuinely clean run. Measured against three real outage
    modes (connection refused, dead DNS, 502). The run now asks the service directly whenever the
    report is ambiguous, and reports "vulnerabilities NOT checked" when nobody answers.
  - **Exit 0 with unreadable output** fell through every branch — not blocking, not degraded — and
    printed a tick with a literal `0` beside it.
  - **A genuine failure could degrade into a warning**, because a bare `5xx` was matched anywhere in
    the error text: `audited 503 packages` and `gave up after 504 ms` both qualified.

  Working offline now yields a warning where it used to yield a green tick. That is the correction,
  not a regression: offline, nothing was checked.

- **Suppressed advisories are rendered yellow, never grey, and name their severity.** Grey reads as
  "handled" and lets a suppression age out of sight. The annotation now says which severity it
  refers to (`1 high not listed`), so a mixed line cannot be misread as the critical being the
  assessed one.

### Added

- Tests for the audit accounting (`test/audit-report.test.ts`, `test/check-audit-wiring.test.ts`),
  and `lint` now covers `scripts/` as well as `src/`. Everything under `scripts/` had been outside
  every gate in the repo — vitest, oxlint, oxfmt, `vue-tsc` and CI alike — so a defect there could
  not be caught by anything. Each guard is verified by mutation: removing it turns a test red.

## [1.18.0] - 2026-09-02

### Breaking

- **The same false promise, one level down.** 1.17.0 removed the top-level `...baseClient` spread
  and left `...baseClient.signIn`, `...baseClient.signUp` and `...baseClient.twoFactor` in place.
  Those sub-objects are proxies too — `Object.keys(baseClient.twoFactor)` is `[]` — so they spread
  nothing at runtime while the type kept declaring everything. Four methods therefore survived the
  release whose entire point was removing exactly that:

  `twoFactor.getTotpUri`, `twoFactor.sendOtp`, `twoFactor.verifyOtp`, `signIn.social`

  They are gone from the type now. As in 1.17.0, calling one already threw `TypeError` at runtime,
  so nothing that worked stops working — the crash moves to the build. `getTotpUri` is the one to
  know about: it renders the TOTP QR code, and it is what a project reaches for next. Ask if you
  need it; each listed method is a promise this package then keeps across versions.

### Fixed

- **`setUser()` takes a Better-Auth session user unchanged.** Better Auth declares its session
  user's `image` as `string | null | undefined`; `LtUser.image` was `string | undefined`. Passing
  `getSession().data.user` straight in therefore did not compile — the two sides mean the same
  thing by "no picture" and write it differently — so every consumer combining them wrote the same
  normalising line.

  `setUser` now accepts `LtUserInput` and normalises `null` to `undefined` on the way in.
  `LtUser.image` deliberately stays `string | undefined`: widening it would have pushed a second
  empty case onto everyone who only READS the user, to spare the few who write it.

  This defect predates 1.17.0 and was invisible until it: consumers reached the session through
  untyped `$fetch`, and this package's own call sites hid it behind `as LtUser`.

### Added

- **A type-level guard for the client surface**, because a runtime one provably cannot do this job.
  Re-adding a spread leaves the runtime suite green — against a faithful proxy fixture the spread is
  inert there too, which is precisely why 1.17.0's guard did not catch its own gap. The promise is
  now asserted where it is made, in `test/auth-types.test-d.ts`.

## [1.17.0] - 2026-09-02

### Breaking

- **The auth client no longer declares Better-Auth methods it never had.** `createLtAuthClient()`
  began with `...baseClient` under a comment claiming it spread "all base client properties and
  methods". It spread nothing: Better Auth builds its client with `createDynamicPathProxy`, a
  `Proxy` over an empty function with no `ownKeys` trap, so it owns no enumerable properties and
  `Object.keys({ ...baseClient })` is `[]`.

  TypeScript spreads DECLARED members regardless, which is what made this dangerous rather than
  merely useless. `LtAuthClient` is `ReturnType<typeof createLtAuthClient>`, so roughly fourteen
  methods were promised by the type, offered by autocomplete and accepted by the compiler — and
  `undefined` when called.

  **What changes for you:** code calling one of those methods stops compiling. It already threw
  `TypeError` at runtime, so nothing that worked stops working — a crash moves to the build, where
  it is visible. The version stays a minor because the MAJOR digit tracks the Nuxt major (1.x is
  Nuxt 4); see the migration guide for the affected names and what to do instead.

### Added

- **`sendVerificationEmail`, `verifyEmail` and `getSession` are passed through.** All three had a
  caller in the wild and none of them existed at runtime, so three projects independently rebuilt
  them against raw `$fetch` — which read as three teams going their own way and was in fact the
  only thing that worked.

  `sendVerificationEmail` is a bare passthrough on purpose: `callbackURL` is the value that goes
  into the mail, and Better Auth resolves a relative one against the API origin, where the route
  does not exist. The mail still goes out and the user follows a link to a 404. Normalising it
  here would hide the mistake until the next caller made it somewhere unseen.

- **`pnpm peers check` runs in the `check` chain.** `pnpm audit` and a peer check answer different
  questions, and a tree can pass one while failing the other — lifting a package onto a patched
  version is exactly the move that satisfies audit and leaves a sibling behind as an unmet peer.

### Fixed

- **A raw `$fetch` error now translates.** `useLtErrorTranslation()` read `err.message` for anything
  `instanceof Error`, and ofetch's `FetchError` keeps the TRANSPORT line there
  (`[POST] "/iam/reset-password": 400 Bad Request`) with the response body in `data`. The backend
  message — the only one that can carry a `#LTNS_` marker — was never looked at, and the transport
  line was shown to the user as if it were an explanation. The `obj.data?.message` fallback that
  existed for this case was unreachable for every real fetch error.

  Extraction now reads `data.message` first and falls back to the thrown message when there is no
  usable body. Unwrapping at the call site (`err.data?.message ?? err`) is no longer necessary.

### Documentation

- `translateError` documents two traps that cost real debugging time: `translateError(x) || 'Fallback'`
  never reaches the fallback, because an unrecognised message is returned unchanged and is therefore
  truthy; and callers must branch on the error CODE, not the message, since Better Auth answers
  `POST /reset-password` with five different errors under one `400`.

## [1.16.0] - 2026-09-02

### Fixed

- **`changePassword` silently discarded `revokeOtherSessions` — check your app after upgrading.**
  The wrapper rebuilt the request body from `{ currentPassword, newPassword }`, so any further
  option the caller passed was dropped between the call and the request. Better Auth reads and
  acts on `revokeOtherSessions` (`update-user` route), so a caller who set it got a successful
  password change **and every other session left open** — no error, no warning.

  This is the option you set after a password was compromised, which is what makes it worse than
  the four other occurrences below: the caller believes foreign sessions were ended. If your app
  passes it, verify after the bump that other sessions are actually terminated.

- **`twoFactor.enable` silently dropped `method` and `issuer`.** Its body schema is
  `{ password, method, issuer }`; the wrapper rebuilt it as `{ password }`. So
  `enable({ password, method: 'otp' })` — email/SMS codes — quietly set up TOTP instead, and a
  custom `issuer` never reached the authenticator app. Same shape as the `changePassword` defect
  above, and equally shipped.

- **Hashing wrappers forward the caller's parameters instead of rebuilding them.** The same
  field-whitelist shape affected `resetPassword` and the three `twoFactor` methods, while
  `signIn.email` and `signUp.email` already spread correctly — an inconsistency that is exactly
  why it went unnoticed. A hashing wrapper replaces ONE field; it is never a whitelist. New Better
  Auth options now work by default rather than needing a change here.

  **Being precise about which of these lost data.** Measured against the installed better-auth
  1.7.1 rather than assumed: `changePassword` (`revokeOtherSessions`) and `twoFactor.enable`
  (`method`, `issuer`) genuinely dropped options the server reads — those are the two defects.
  `resetPassword` did NOT: its body schema is `{ newPassword, token }` and nothing else, so the old
  whitelist happened to pass exactly what the endpoint accepts. `redirectTo` lives only on
  `requestPasswordReset`, which was never wrapped and still is not. Fixing `resetPassword` and the
  other `twoFactor` methods is consistency and future-proofing — a schema gaining a field must not
  need a change here — not a repaired data loss.

  Pinned by `test/auth-client-hashing.test.ts`, which asserts what actually reaches the request
  payload for all seven wrappers: the hash arrives, the plaintext appears nowhere, and the
  forwarded options survive. `test/auth-client-param-forwarding.test.ts` keeps the narrower
  source-level half — a spread is present at each call site, visible in review.

  **Why the runtime test is the one that matters**, stated because an earlier draft of this entry
  claimed the opposite: a source-shape assertion catches a whitelist rebuild but NOT the inversion
  `{ newPassword: hashed, ...params }`. That is valid JavaScript, `params` still carries the raw
  value, the spread overwrites the hash — the **plaintext password goes on the wire** — and the
  shape test passed 11/11 with exactly that applied. A guard a defect satisfies is worse than no
  guard, because it also carries the reassurance. Both mutations were re-run against the new test;
  both go red.

  `test/auth-types.test-d.ts` covers the other boundary, and `vitest.config.ts` now enables
  `typecheck` so it actually runs — a `.test-d.ts` file is otherwise collected by nothing.

### Changed

- **The three widened signatures use a generic parameter instead of `& Record<string, unknown>`.**
  TypeScript gives a `type` alias an implicit index signature and an `interface` deliberately none,
  so the intersection rejected an interface-typed variable or a `Ref<Form>.value` — the dominant
  shapes in this stack. That is the same boundary 1.15.0 broke and 1.15.1 reverted; twice in one
  release line is a pattern, so it is now asserted from the outside in
  `test/auth-types.test-d.ts` rather than left to review.

  The generic also restores the excess-property check that widening had removed: a stray
  `changePassword({ …, password: plaintext })` type-checked and would have travelled in the
  request body into proxy logs and error reporters. The foreign credential keys are typed `never`.

### Added

- **`useLtAuth()` exposes `requestPasswordReset` and `resetPassword`.** The composable offered
  `changePassword` but neither reset method, so a project building a reset page had to reach past
  it — and one that did hand-rolled the client-side hashing, sent a password shaped differently
  from what the server verifies, and desynchronised the two credential stores (fixed on the server
  side in `@lenne.tech/nest-server` 11.38.0). The gap is what created the workaround.

  **No backend bump is required for this release.** `revokeOtherSessions` and the `twoFactor.enable`
  fields are read by Better Auth itself, on every nest-server version. The 11.38.0 reference above
  is background — that release fixes the server half of the same defect and additionally makes
  plaintext-sending clients work; for this client, which hashes, it changes nothing.

  Both are straight passthroughs, arguments included. `redirectTo` MUST be an absolute app URL:
  Better Auth resolves it against the API origin, so a relative value lands on the API host where
  the route does not exist — 403, no mail sent, nothing visible in the browser. In an lt starter
  project `appUrl()` builds one and throws rather than returning something relative; that helper
  lives in the **starter** (`app/utils/app-origin.ts`), not in this package, so elsewhere use
  `new URL(path, config.public.siteUrl).toString()`.

  Documented for consumers in `CLAUDE.md` ("Password Handling") and the README, including the two
  things people get wrong: `redirectTo` carries a live reset token and must never be built from
  user input, and a minimum password length can only be enforced in your form — better-auth checks
  it against the value it receives, which is always a 64-character hash on this path.

### Migration

See [`migration-guides/1.15.x-to-1.16.0.md`](migration-guides/1.15.x-to-1.16.0.md). Short version:
upgrade the package, and if your app passes `revokeOtherSessions` or `twoFactor.enable`'s
`method`/`issuer`, verify they now take effect. No backend bump, no config changes.

### Known limitations

- **`changePassword`, `requestPasswordReset` and `resetPassword` still return `Promise<unknown>`,**
  so a consumer cannot read `data` / `error` without a cast. Widening it to better-auth's real
  result type is worth doing and is deliberately **not** in this release: 1.15.0 narrowed this type
  surface and broke consumers, 1.15.1 reverted it, and 1.16.0 already changes it once more. A third
  move at the same boundary in the same release is a bad trade. When it happens it needs its own
  case in `test/auth-types.test-d.ts`, asserted against the real return object — and not via
  `Parameters<typeof …>`, which reintroduces exactly the better-auth coupling 1.15.1 removed.

- **`admin.createUser` and `admin.setUserPassword` pass the password through UNHASHED.** They are
  the only credential-carrying methods here that do not hash. Harmless today —
  `@lenne.tech/nest-server` does not register better-auth's `admin()` plugin and offers no option
  to, so those routes 404 — but `auth.enableAdmin` defaults to `true`, so the client plugin is
  registered in every consuming project. Enabling `admin()` server-side is a **lock-step** change
  across both repos in one release: the routes join nest-server's password-normalisation table and
  these two methods get `ltSha256` wrappers here. Half of it produces accounts nobody can log in
  with. Hashing here pre-emptively would be equally wrong — it would build a client expectation the
  server does not answer.

### Note on the reverse direction

Spreading means caller keys that were previously discarded now reach the server. In practice this
changes nothing — better-auth validates each route body with a zod schema that strips unknown keys
— but it is a behaviour change in the "what leaves the browser" direction, so it is stated rather
than left to be discovered. The type-level guard above is what keeps a stray *credential* out of
that payload.

## [1.15.1] - 2026-08-23

### Fixed

- **Reverts the 1.15.0 type-surface change that broke consuming projects.** 1.15.0 replaced the
  `as any` casts in `auth-client.ts` with a hand-written interface. That narrowed the wrappers'
  `options` parameter from `any` to `unknown` — and better-auth derives each action's **return**
  type from that generic, so returns collapsed and the plugin surfaces (`passkey`, `admin`,
  `twoFactor.verifyTotp`, `twoFactor.verifyBackupCode`) became `| undefined` with no way for a
  consumer to narrow them.

  Measured in `nuxt-base-starter`, same starter code, only the dependency swapped:

  | nuxt-extensions | `typecheck` |
  |---|---|
  | 1.14.0 | 0 errors |
  | 1.15.0 | **14 errors** |

  The published type surface of `auth-client.d.ts` is now byte-identical to 1.14.0 again.
  Everything else 1.15.0 shipped — the peer-range narrowing, the guards, the stub and passkey
  fixes — is unaffected and stays.

  **If you are on 1.15.0, upgrade.** Nothing else is required; the runtime never changed, only
  the declarations.

### Added

- **The consumer gate now typechecks, not just builds.** `scripts/check-consumer-build.mjs`
  installs the packed tarball into a throwaway project and compiles type-level assertions against
  it, so a change that keeps the module *running* but makes it unusable to *compile against* fails
  before release. This is the gate whose absence let 1.15.0 out: `check` was 10/10 green, 291 tests
  passed, and `nuxt build` in a real consumer succeeded — the break was visible only to `tsc`.

  Verified against the defect it exists for: reapplying the 1.15.0 `auth-client.ts` turns it red
  with named messages (`authClient.passkey became optional`, …); the fix turns it green. Its known
  limit is documented in the script — it catches a type going useless, not a concrete union
  narrowing to a different concrete union.

## [1.15.0] - 2026-08-23

> **Release order matters for this one.** Ship `@lenne.tech/nest-server@11.37.0` first, or in the
> same wave. Publishing this release on its own recreates the exact split it exists to close —
> see "Do not release this alone" below.

### Breaking

- **The `better-auth` peer range is narrowed to one minor line.** It was `>=1.0.0` for both
  `better-auth` and `@better-auth/passkey`; it is now `>=1.7.1 <1.8.0`.

  **What breaks:** a project resolving `better-auth` below 1.7.1 now fails to install. `npm` errors
  with `ERESOLVE`, `pnpm` errors under its strict-peers default. This is intentional — that install
  was already broken at runtime, it just failed later and less clearly. See **Migration** below.

  The version digit stays a MINOR deliberately. In this package the MAJOR tracks the **Nuxt** major
  the module targets — `1.x` is Nuxt 4 — so it moves when, and only when, Nuxt moves. Everything of
  our own ships in a minor, breaking changes included. The `### Breaking` heading is what carries
  the warning instead, so nobody reads the version number as a promise it does not make.

  **Why 1.7.1 and not 1.7.0:** `@better-auth/passkey@1.7.1` peer-requires `better-auth: ^1.7.1`, so
  a floor of `1.7.0` would bless a pair that cannot install cleanly. `test/peer-dependency-ranges.test.ts`
  now asserts this rather than leaving it to a reviewer to notice.

  **Why an upper bound and not `^1.7.0`:** better-auth breaks in **minor** releases. 1.7 removed the
  `./plugins/oidc-provider` and `./plugins/mcp/client` subpath exports and changed the 2FA response
  shape. This module never imported either subpath — they are cited as evidence of upstream's
  release policy, not as something that hit us — but they are why a caret would re-open the hole at
  1.8.

  **What actually requires 1.7, precisely:** not this package's own source. Nothing in `src/` reads
  a 1.7-only field; `auth-client.ts` forwards the `twoFactor.enable` result to callers untouched.
  The requirement is at the **protocol** level: better-auth 1.7 gives `twoFactor.enable` a
  discriminated result carrying `method` (`{ method: "otp" }` or `{ method: "totp", totpURI,
  backupCodes }`), which 1.6.26 never sends. This module is the client half of that protocol and
  re-exports the shape to consumers, whose 2FA UI reads the discriminant. So a 1.7 client against a
  1.6 server produces a response the application cannot interpret.

  Second reason, independent of the first: the old range admitted versions carrying published
  advisories on surfaces this module wraps — including a 2FA bypass (GHSA-xg6x-h9c9-2m83, `<1.4.9`)
  and passkey deletion via IDOR (GHSA-4vcf-q4xf-f48m, `<1.4.0`). `>=1.0.0` declared those
  acceptable. The new range excludes every known 1.x advisory.

  **Why it matters beyond this package:** better-auth is one protocol with two ends. This module
  is the client end and `@lenne.tech/nest-server` is the server end, and until now the two
  declared it differently — nest-server pinned it as a hard dependency (1.6.26), so a fullstack
  project could move the app to 1.7.1 and the api could not follow. Every 2FA activation in every
  fullstack project failed, with a generic client error and nothing unusual in the server log.
  Both repos' checks were green throughout: each was internally consistent, and only the assembled
  workspace ever had both halves.

  nest-server 11.37.0 makes its side a peer with the **same** range (it additionally peers
  `@better-auth/core`, which this package does not import and therefore does not declare — do not
  copy that one into an app). From here the two must be raised together, in one release.

  **Do not release this alone.** Publishing 1.15.0 while nest-server is still 11.36.5 does not fail
  loudly: `lt-monorepo` sets `autoInstallPeers: true`, and `projects/api` and `projects/app` are
  separate workspace packages, so the api quietly keeps 1.6.26 while the app resolves 1.7.x. That is
  the silent split described above, reproduced — not prevented.

  **Migration**

  1. Raise `@lenne.tech/nest-server` to `11.37.0` and follow its migration guide. It carries a
     **data** migration (`account.issuer`) that no build will warn you about.
  2. Pin both packages, workspace-wide in a monorepo so the api and the app cannot drift:

     ```yaml
     # pnpm-workspace.yaml
     overrides:
       better-auth: 1.7.1
       '@better-auth/passkey': 1.7.1
     ```

  3. Verify a 2FA activation end to end. That is the flow the split breaks, and the one no
     build step checks.

  If you skip step 1, 2FA activation fails at runtime while every project's `check` stays green.

  **Emergency escape hatch.** If an advisory ever lands on 1.7.x with the fix only in 1.8.0, do not
  widen the range in a panic — override it locally and open an issue so both framework repos move
  together:

  ```jsonc
  // consumer package.json — temporary, until nuxt-extensions ships a matching release
  "pnpm": { "peerDependencyRules": { "allowedVersions": { "better-auth": "1.8.x" } } }
  ```

### Added

- **Guards for the invariants this release depends on.** The narrowed range was previously a claim
  nothing could check; these make it enforceable.

  - `test/peer-dependency-ranges.test.ts` — asserts every published peer range is satisfied by the
    devDependency the suite actually runs against, including the optional `@better-auth/passkey`
    that no other process in the repo touched, and that our floor is not one `@better-auth/passkey`
    rejects.
  - `test/better-auth-contract.test.ts` — pins the better-auth surface this module consumes
    (subpath exports, the plugin factories, and the `method`-discriminated `enable` response), in
    the spirit of `test/upstream-dom-contract.test.ts`. Turns "the code requires 1.7" from an
    assertion into something the suite proves.
  - `test/module-version-sync.test.ts` — covers `scripts/sync-module-version.mjs`, including the
    not-found guard whose removal previously cost zero test failures, plus a check that the newest
    CHANGELOG heading matches `package.json`.
  - `test/optional-peers.test.ts` — now pins the passkey stub against the **real** package rather
    than only asserting it in isolation.
  - CI (`build.yml`, `publish.yml`) now runs `format:check`, `version:check` and `check:manifest`.
    They previously ran on a maintainer's laptop only, so `pnpm test` was the sole enforced gate —
    including on the publish path.

### Fixed

- **`@better-auth/passkey` stub no longer breaks consumer builds that import more than
  `passkeyClient`.** The stub is aliased over the specifier app-wide (Vite *and* Nitro), so a
  consumer importing `PASSKEY_ERROR_CODES` or `getPasskeyActions` from
  `@better-auth/passkey/client` hit an unresolved-export failure — the same class of error the stub
  exists to prevent, merely relocated. The stub now mirrors the real package's full export surface,
  and its actions reject rather than resolving falsely.
- **Passkey detection no longer misses a package the consumer installed.** `tryResolveModule` now
  resolves against the consumer's `rootDir` as well as this module's own location. Under a strict,
  non-hoisted install the package is only reachable from the consumer's tree, so passkeys were
  silently disabled with nothing but a warning.
- **The module no longer dumps its resolved config into every consumer build.** The verbose banner
  is now dev-only; it was writing three lines of our configuration into other teams' production CI
  logs for no diagnostic value there. A single `[@lenne.tech/nuxt-extensions] v1.15.0` line still
  prints unconditionally, and deliberately so: `scripts/check-consumer-build.mjs` asserts that the
  packed module announces itself during a consumer's `nuxt build`, which is how it proves the
  tarball actually registered instead of silently doing nothing.

### Changed

- **`auth-client.ts` reaches better-auth's plugin surfaces through one documented type assertion**
  instead of twelve separate `as any` casts, each with its own eslint suppression. Twelve
  suppressions read as twelve unexamined decisions. The erasure itself is structural — the plugin
  array is built from runtime flags, so better-auth cannot infer the action surface — but the
  narrowed range makes a hand-written shape stable enough to be worth declaring, and
  `test/better-auth-contract.test.ts` pins it against the real package.

## [1.14.0] - 2026-08-23

Started as a one-line fix for a defect 1.13.0 shipped, and a review found three more problems in
the same file — including one worse than the original. The scope grew accordingly.

### Fixed

- **Form label repair no longer skips disabled and readonly fields.** 1.13.0 excluded
  `[disabled]` from the controls a label may be re-pointed at. Where a field's only control was
  disabled that left nothing eligible, so the repair never ran and the label stayed pointing at
  nothing — the plugin reproduced the exact defect it exists to fix, on every read-only form.
  Measured in a consuming app: a full Playwright suite went from 818/818 to 812/6, and the six
  failures were all read-only forms whose fields had lost their accessible name.

  A disabled control is rendered, stays in the accessibility tree and is announced. WCAG 1.3.1
  and 4.1.2 apply to it unchanged, and WCAG's only carve-out for inactive components is contrast
  (1.4.3 / 1.4.11) — there is no naming exemption anywhere. Note the repair restores the
  accessible **name** only for such a field: a disabled control prevents click dispatch and is
  not focusable, so the label's click-to-focus half is dead either way. On a read-only form the
  name is the entire value, because that is a page people read rather than operate.

- **Partially disabled radio and checkbox groups are no longer mis-bound.** This is the more
  dangerous half of the same defect and it went unnoticed until review. With one item disabled,
  `[disabled]` filtered it out, exactly one control remained eligible, the group rule never
  engaged — and **every caption in the group was bound to the one enabled item**. Clicking "No"
  then selected "Yes": a value the user never chose, submitted silently. That is precisely the
  outcome the plugin's own "refuses to guess" rule exists to prevent.

- **Reka's submit proxy is now identified by what it actually renders.** The exclusion list
  assumed `type="hidden"`. Reka renders `VisuallyHidden as="input"` with `feature: 'fully-hidden'`,
  producing an off-screen input carrying `data-hidden` and `tabindex="-1"` — with `type="checkbox"`
  or `type="text"`, never `type="hidden"`. `aria-hidden` joined that variant only in reka-ui
  2.10.1; on 2.9.x `data-hidden` is the sole identifier.

  The proxy is excluded on `[data-hidden]:not([id])`, and the `:not([id])` is load-bearing:
  Nuxt UI's `UFileUpload` renders the user's real file input through the same mechanism and puts
  the FormField id on it. An unqualified `[data-hidden]` excluded that field's only control.

### Added

- **`aria-describedby` is repaired too.** The same hydration divergence breaks it, for the same
  reason, and the consequence is worse. `FormField` renders its error / help / description
  containers with `:id` as a compiled binding, so Vue force-patches those ids on hydration; the
  matching `aria-describedby` reaches the control through a `v-bind` spread and does not get
  patched. Every validation error then points at an id that no longer exists — a sighted user
  sees "Required field", a screen-reader user gets silence (WCAG 3.3.1 / 3.3.3). Repaired
  token-wise, so application-authored references survive untouched.

- **Radio and checkbox groups are named via `aria-labelledby`.** Their FormField id lands on a
  `<div role="radiogroup">`, and `for` only resolves against labelable elements — so a repaired
  `for` was inert there no matter what. `aria-labelledby` names the group without touching any
  item, which makes it strictly safer than the `for` repair. Never overwrites naming the
  application wrote itself.

- **Select, checkbox and switch fields are repaired.** Nuxt UI puts the FormField id on a
  `<button>` for those three families, and `button` is a labelable element. They were previously
  exempt — their only native control is reka's proxy, correctly excluded, leaving nothing
  eligible. Narrowed to `[data-slot="base"]` so an ordinary submit or icon button inside a field
  is not mistaken for the control.

- **`formLabelAssociation.observeDeferred`** (default `true`) — a `MutationObserver` that catches
  server-rendered subtrees hydrating after the repair window closes. `hydrate-on-visible` fires on
  scroll and `hydrate-on-interaction` on a click, either of which can be long after mount; no
  fixed window reaches those. It reacts only to added subtrees that actually contain a field
  label and coalesces a burst into one sweep per frame.

- Two guards against a repair that would be worse than the defect it replaces: a control that
  already has a working label is left alone (multiple labels **concatenate** into one accessible
  name), and an id that is not unique in the document is never written (`for` resolves through
  `getElementById`, which returns the first match). A control hidden by `display:none` is also
  ignored — binding there gains no name yet marks the field healthy forever.

- `maxRepairMs` is clamped to `[0, 30000]`. A delay past 2^31 overflows `setTimeout` and fires
  immediately, silently turning an over-large window into no window at all.

### Changed

- The development warning fires **once per page** instead of once per sweep, and names the
  repaired fields instead of only counting them. Repaired labels carry `data-lt-label-repaired`,
  so a consuming project can assert on it in E2E — the 1.13.0 defect was found by a Playwright
  suite, not by anyone reading a console.

### Tests

- **`test/upstream-dom-contract.test.ts` (new).** `reka-ui` and `@nuxt/ui` are now devDependencies,
  because the plugin's selectors are assertions about those libraries and nothing here could check
  them: neither package was installed, so every fixture was hand-transcribed from something
  observed once, elsewhere. That is not a theoretical weakness — it is the direct cause of the
  1.13.0 defect. The proxy fixture was invented as `<input type="hidden">`, the invented shape was
  caught by the invented selector, the suite went green, and the wrong theory shipped.

  This file renders the real components and reads the real sources. It is the tripwire: when reka
  renames `data-hidden` or Nuxt UI stops stamping `data-slot`, it fails — instead of the rule
  tests staying green over a plugin that has silently stopped working.

- 19 → 64 cases across three files, and each guard above is pinned by a case that fails when the
  guard is removed (verified by mutation, not by inspection). Test names now state what each case
  proves: the old "skips the hidden form-value proxy" described a fixture reka never renders, and
  that misnaming is how the wrong theory survived review in the first place. Cases that are
  characterisation rather than regression say so.

### Upgrade

No configuration change is required, and there is no API change.

- **If you set `formLabelAssociation.enabled: false` to work around the 1.13.0 read-only-form
  regression, remove it.** That is the defect this release fixes, and the option now costs you
  the group, `aria-describedby` and select/checkbox/switch repairs as well.
- Accessible-name assertions against disabled or read-only fields that failed on 1.13.0 pass
  again — un-skip any specs you parked.
- Expect `aria-describedby` and `aria-labelledby` to change after mount on affected fields, in
  addition to `for`. Never assert on generated id values; assert on the accessible name.
- Set `observeDeferred: false` if you render no lazily hydrated server content and would rather
  not carry a `MutationObserver`.

## [1.13.0] - 2026-08-23

> **Superseded.** The exclusion of `disabled` controls described below was a defect: it stopped
> the repair on every field whose only control was disabled, and mis-bound partially disabled
> radio groups. Both were fixed in [1.14.0](#1140---2026-08-23). The entry is kept unedited as
> the historical record.

### Added

- **`<label for>` associations broken by hydration are repaired.** Nuxt UI's `FormField` derives the label's `for` and the control's `id` from a single `useId()` call, so they cannot disagree — unless `useId()` itself returns different values on server and client, which it does whenever the two walk a different number of async boundaries. Measured against `@nuxt/ui` 4.11.x: the SSR payload has both at `v-0-4-2`; after hydration the label still says `v-0-4-2` and the control says `v-0-1-2`.

  Vue 3.5.39 did not cause this, it exposed it ([vuejs/core#9083](https://github.com/vuejs/core/pull/9083) force-patches an element's dynamic props during hydration). The asymmetry is a component boundary: the control's `id` is a compiled element binding and is force-patched; the label's `for` is a prop on reka-ui's `Label` and arrives through `$attrs`, which is not in that set.

  The cost is not cosmetic. Without a placeholder the control has no accessible name at all — a screen reader announces "edit text, blank". **With** a placeholder it gets the placeholder as its name instead, so the visible label is no longer part of it and speech input stops working. Clicking the label focuses nothing either, and on a checkbox or radio the label is the primary hit target rather than a convenience. Tests addressing fields the way assistive technology does (`getByRole('textbox', { name })`) stop finding them.

  `runtime/plugins/form-label-association.client.ts` re-points dangling Nuxt UI field labels at the control in their own field, at `app:mounted` and for a bounded window afterwards. New options: `ltExtensions.formLabelAssociation.enabled` (default `true`) and `maxRepairMs` (default `1500`, for server-rendered subtrees whose hydration is deferred behind `hydrate-on-visible` or an unresolved `<Suspense>`).

  **This is a stopgap.** The right fix is for the id not to diverge; this exists because the divergence sits in the framework stack rather than in any one application.

### Notes on the approach

- **The repair refuses to guess, and that rule is the load-bearing part.** It only fires when the field holds exactly one eligible control. A dangling label is inert and visible; a mis-pointed one is confidently wrong and silent — and on a radio or checkbox a click on the caption would change a value the user never chose. Verified against `@nuxt/ui` 4.11.0: `RadioGroup` renders one `data-slot="root"` with N item labels whose ids all derive from the group's `useId()`, and `CheckboxGroup` does the same through its child `Checkbox` components. Both are therefore skipped rather than having every caption bound to the first option.
- Hidden form-value proxies, `aria-hidden` and `disabled` controls are excluded. Reka-based components render a hidden native control beside the visible one; pointing a label at it restores neither the accessible name nor click-to-focus — and because the association would then *resolve*, the healthy-check would suppress any correct repair from then on.
- Only Nuxt UI's own field labels are touched (`label[data-slot="label"][for]`). Scanning every `label[for]` would rewrite application-authored labels that merely sit inside some component root.
- "Already resolves" is not treated as "healthy" on its own. Server and client ids come from the same generator space on the same page, so a stale server id can resolve to a *different* field's control; an association that resolves outside its own field is repaired rather than left naming the wrong control forever.
- **`for` is repaired rather than `aria-labelledby` added**, because `for` carries both the accessible name and click-to-focus.
- The repair announces itself with a `console.warn` in development. A silent repair masks the defect, removes the pressure to fix it upstream, and leaves the next developer looking at a `for` attribute nobody in the codebase wrote.

### Tests

- `test/form-label-association.test.ts` — 19 cases against DOM fixtures, so they run without `@nuxt/ui`. Beyond the happy path they pin every way the repair must NOT fire: radio and checkbox groups, hidden/`aria-hidden`/`disabled` controls, button-only fields, application-authored labels, and an association that already resolves inside its own field. Plus the cases it must handle: `<textarea>` and `<select>`, an id collision that resolves to another field, an element-scoped root, idempotence, and an eleven-field page.

## [1.12.0] - 2026-08-23

### Added

- **Text typed before hydration is no longer silently erased — for the input types Vue does not cover.** Until Vue hydrates a server-rendered `<input>`, the element carries no framework listener: what the user types goes into the DOM node, the `input` event lands nowhere, and `v-model`'s mounted hook then writes the model value back over it. The entry is ERASED, not delayed. It is load-dependent, so it hides in development and surfaces on a cold cache, a slow device or a throttled CPU — most often on the sign-in screen, where people type on sight.

  Vue fixed this in **3.5.41** ([vuejs/core#14411](https://github.com/vuejs/core/pull/14411), merged 2026-08-04): on hydration it compares the field's live value against what the server rendered and adopts the typed value into the model instead of overwriting the node. **That adoption is gated on `type="text"` and `textarea`.** Every other type still loses the entry — `email`, `password`, `tel`, `url`, `search`, `number` — which is precisely what a sign-in form is made of. Widening the gate is tracked upstream as [vuejs/core#15210](https://github.com/vuejs/core/issues/15210) (open, `p2-edge-case`, no milestone).

  `runtime/plugins/pre-hydration-input.client.ts` closes the remaining gap: at `app:beforeMount` the bundle has loaded but hydration has not run, so every field still holds what was typed; at `app:mounted` anything that was overwritten is written back with a synthetic `input` event so `v-model` adopts it. A field counts as edited when its value differs from `defaultValue` — the same test Vue itself uses, so values the server pre-filled are never mistaken for user input. A browser autofill that lands before hydration is recovered the same way.

  New options: `ltExtensions.preHydrationInput.enabled` (default `true`) and `maxRestoreMs` (default `1500`, for subtrees whose mount is deferred behind an unresolved `<Suspense>`).

  **This is a stopgap.** When Vue covers the remaining types, delete the plugin — `test/pre-hydration-input.test.ts` pins the current gate and will fail on the types Vue takes over, which is the signal.

### Changed

- Dependency maintenance ahead of the release. The one runtime dependency, `@nuxt/kit`, now resolves to 4.5.2 instead of 4.4.8 — the module is developed against Nuxt 4.5.2, and building against an older kit than the Nuxt it targets is how two copies end up in a consumer's tree. The declared range stays `^4.0.0`: a published library must not narrow what its consumers may resolve.
- `better-auth` and `@better-auth/passkey` raised 1.6.23 → 1.7.1 (dev + peer). **Worth knowing if you use 2FA:** better-auth 1.7.0 changed `twoFactor.enable` to return a discriminated result carrying `method: "otp" | "totp"`, which has to be narrowed before reading `totpURI` or `backupCodes`. This module's wrapper passes the result through unchanged, so nothing here needed migrating — but your own code that reads those fields does. The peer range remains `>=1.0.0`, so this is not forced on you.
- TypeScript stays on 5.9.3. TypeScript 7 is available but `vue-tsc` 3.3.11 still resolves `typescript/lib/tsc`, a path TypeScript 7's `exports` map no longer exposes, so the type-check gate would break. Revisit once Volar declares TS 7 support.
- Toolchain and test dependencies refreshed: `vitest` + `@vitest/coverage-v8` 4.1.11, `vue-tsc` 3.3.11, `oxlint` 1.79.0, `oxfmt` 0.64.0, `@nuxt/module-builder` 1.0.3, `@playwright/test` 1.62.1, `@types/node` 26.2.0, `happy-dom` 20.11.6. The oxfmt bump reformatted three transition components (whitespace only).

### Security

- Two `overrides` in `pnpm-workspace.yaml` had drifted into downgrade locks and were raised: `postcss` 8.5.24 → 8.5.26 and `brace-expansion` 2.1.2 → 2.1.4. The postcss one was concretely harmful — part of the tree already requested 8.5.26 on its own while the override held another consumer at 8.5.24, so two copies were being installed. `pnpm audit` reports zero findings across all severities.

### Notes on the approach

- **A `readonly`-until-mounted guard was built first and then removed.** Declining the keystroke looks like the obvious remedy and is worse: the user faces a field that looks usable and silently refuses, which reads as a broken page. Measured costs beyond that: `readonly` is the documented technique for SUPPRESSING browser autofill and the load-time autofill pass runs inside exactly that window; screen readers announce "read only" and never announce the silent flip back; mobile browsers do not raise the on-screen keyboard for a readonly field, and do not raise it after the attribute is removed either, because presentation is tied to the focus gesture. Preserving the entry avoids all of it, because the field is never anything other than a normal editable field.
- The plugin is library-agnostic — it protects every `<input>` and `<textarea>` on the page, whatever rendered it. The earlier approach wrapped three Nuxt UI components via `components:extend` and a Vite `resolveId` plugin; none of that machinery survives, and `@nuxt/ui` is not a dependency of this package in any form.

### Tests

- `test/pre-hydration-input.test.ts` — 14 cases. Seven pin what Vue 3.5.41 itself does, against real `vModelText`: `text` and `textarea` are adopted, `email` / `password` / `search` / `tel` / `url` are erased. The rest cover the plugin's own parts: which fields count as edited (a server-pre-filled value does not; the same value typed over does), and that restoration dispatches an `input` event rather than only assigning `.value` — without the event the model keeps the old value and the next render wipes the node again.

## [1.11.2] - 2026-08-12

### Fixed

- **A session that had genuinely expired no longer looks like an empty page.** Two independent bugs in the 401 path lined up so that neither a dead session nor a mere permission error produced the right outcome. Both were found in a consuming project, where the symptom was a hub that said "no tool unlocked for this clinic" to anyone whose session had run out — people called their clinic management when all they needed was to sign in again.
  - **The session probe ran without the session cookie.** `fetchWithAuth` omits cookies in JWT mode, and every successful login pre-fetches a JWT (`switchToJwtMode()` flips `authMode` to `'jwt'`), so the interceptor's `/get-session` probe was effectively always bearer-only. Better Auth resolves that endpoint from the session COOKIE alone and answers `200` with a `null` body when it sees none — byte for byte what a signed-out visitor gets. The probe therefore read *every* authenticated JWT-mode session as dead, and the first mislabelled 401 (a permission error the backend returned as 401 instead of 403) ended the session. Measured against a live backend: with cookie → full session, bearer-only → `200 null`. `/get-session` is now in `PATHS_REQUIRING_COOKIES`.
  - **A 401 the interceptor ignored swallowed the 401s behind it.** `isHandling401` was claimed BEFORE the `isAuthenticated` check and always released on a 1 s timer, so a no-op — most importantly the first API call of a page load, which can land before the auth plugin has restored the user from the cookie — blocked the guard for a full second. That is exactly the window the rest of the page's requests arrive in, and among them the ones that would have proven the session dead. The guard is now claimed only while a logout is actually running and released immediately otherwise.

- **A rate limit or a backend hiccup no longer signs anyone out.** `isSessionStillAlive()` treated every non-2xx probe response as "session dead", which folded 429 (Better Auth's rate limiter), 403, and 500/502/503/504 (deploy, gateway restart, cold start) in with a real 401. Only `401`/`403` is a verdict about the session now; anything else non-ok returns "no verdict" and never logs out. Releasing the guard immediately (above) made hitting one of those measurably likelier, so the two changes belong together.

- **A stale JWT no longer leaves the client looping.** In JWT mode the failing request authenticates with the bearer, but the probe's verdict comes from the session cookie — so an expired JWT alongside a live cookie session read as "session alive" and no logout followed. Nothing repaired the bearer either (`refreshJwtToken()` has no internal call site, and `fetchWithAuth` only switches modes on a 401 in *cookie* mode), so the client settled into request → 401 → probe → "alive" → request → 401 … while the UI still showed the user as signed in. A live cookie verdict in JWT mode now mints a fresh token.

- **`import.meta.env.VITE_API_URL` can no longer reach Better Auth as a boolean.** The env object carries a loose index signature — Vite's own keys include booleans — so the `||` fallback chain widened to `string | true`. Nuxt 4.5's stricter types surfaced this; the value is now taken only when it really is a string.

### Changed

- **A positive session verdict is reused for one second.** Releasing the guard immediately means sequential 401s each probe on their own: a page firing several requests the user lacks rights for cost one `/get-session` call per request, and a polled forbidden endpoint doubled its request rate indefinitely (measured: 12 sequential 401s → 12 probes, where the old blanket 1 s hold cost one). Only the `true` verdict is cached — `false` leads straight to logout and `null` must never be cached, because suppressing re-probes after a network blip is precisely the swallowing the guard change removes. The worst case is bounded: a session dying inside the window is noticed up to a second late, never missed.
- **`isAuthEndpoint()` lists the session routes Better Auth actually exposes.** A generic `'/session'` entry stood there and had never matched anything: the routes are `get-session`, `list-sessions`, `revoke-session`, … — in each of them the character before `session` is `-`, not `/`, so the `includes` test was always false. `/get-session` in particular matters, because it is the probe's own URL: exempting it restores the second recursion layer the `isSessionStillAlive()` JSDoc had been claiming (and not having) since 1.8.4.
- Dependency maintenance to clear `pnpm audit`: `nuxt` and `@nuxt/schema` 4.4.8 → 4.5.2 (six advisories, incl. SSR RCE via island props, a payload-cache leak across users, and an auth-gate bypass on mixed-case route rules; the bump also pulls `@nuxt/devtools` onto `^3.4.1`, closing a critical unauthenticated-RPC command execution on the developer's host). `brace-expansion`'s 5.x override floor moved 5.0.8 → 5.0.9 for GHSA-rgw5-rvv9-x895, and a `nanoid@<3.3.17 → 3.3.18` override was added.

### Tests

- `test/auth-fetch-cookies.test.ts` — the credentials decision per mode and path: `/get-session` gets the cookie in JWT mode, ordinary endpoints do not, passkey/2FA keep theirs, and cookie mode sends cookies throughout.
- `test/auth-interceptor.test.ts` — the guard now covers what it must and nothing more (a 401 before hydration does not swallow the next one, no-verdict and permission-error probes are re-evaluated, parallel 401s still collapse to one logout), plus the new verdict rules: 429/502/503 never log out, a positive verdict is reused across a burst, and a live cookie session in JWT mode mints a fresh bearer. The logout test now asserts the redirect target and its encoding, not just that `clearUser` ran.
- A second suite drives a 401 through the real wrapped `globalThis.fetch` rather than the provided handler — the two fetch wrappers decide whether the handler is reached at all and had no coverage.

## [1.11.1] - 2026-07-30

### Changed

- Security overrides pinning `brace-expansion`, `minimatch`, `tar`, `shell-quote`, `svgo` and `postcss` onto patched versions to clear `pnpm audit` advisories (DoS, path traversal). The overrides apply to this repo's own install only — `overrides:` is honoured for the root project of an install, so a consumer gets its own — and are mirrored into `nuxt-base-starter` and `lt-monorepo`, where they do reach a consumer tree.

## [1.11.0] - 2026-07-18

### Changed

- **The `check` Steps report is grouped per project.** The list after "Check PASSED" interleaved workspace, api and app steps in completion order, which parallel groups made hard to scan. Steps are now partitioned per project — workspace-level steps under a `monorepo` header, then one block per member, each in chain order.

### Fixed

- **`check.mjs` is back at parity with the rest of its family.** The wrapper is one maintained code family across `lt-monorepo`, `nest-server-starter`, `nuxt-base-template`, `nest-server` and this repo, and this copy had fallen behind on two discovery fixes: `realChain()` silently dropped a workspace member whose `check` is itself this wrapper, and root-only steps were not being resolved.

## [1.10.0] - 2026-07-16

### Fixed

- **The module reported a stale `meta.version` (frozen at 1.5.2).** `scripts/sync-module-version.mjs` runs on every `prepack` and rewrites `export const version` in `src/module.ts` from `package.json`, but its pattern only matched double quotes (`version = "..."`) while the oxfmt-formatted source uses single quotes. `String.replace` with a non-matching pattern returns the input unchanged, so the script wrote the file back untouched and reported success — the version silently stopped tracking `package.json` after 1.5.2. The pattern now accepts both quote styles, writes single quotes to stay oxfmt-clean, and exits non-zero if the export cannot be found, so a future rename fails loudly instead of silently freezing the version again.
- **Projects that do not install `@better-auth/passkey` could not build.** `package.json` declares the package as an OPTIONAL peer (`peerDependenciesMeta.optional: true`), but `auth-client.ts` imports `passkeyClient` as a *static top-level* import — so the bundler had to resolve the specifier even when a project never enabled passkeys. Vite substituted its optional-peer placeholder and Rollup then died on `"passkeyClient" is not exported by "__vite-optional-peer-dep:@better-auth/passkey/client"`. The declared optionality was a promise the code did not keep. The module now resolves the package once at build time (`tryResolveModule`) and, when it is absent, aliases `@better-auth/passkey/client` onto a no-op stub (for both Vite and Nitro) and forces `auth.enablePasskey` to `false`, emitting one build-time warning that names the package and the opt-out. Projects that *do* install the package are unaffected: `enablePasskey` stays `true` and the real plugin is used. The playground never caught this because it installs every devDependency — only a consumer install surfaces it.

### Changed

- **The exact `packageManager: "pnpm@…"` pin is gone.** It bought no reproducibility — it produced drift: Corepack's `AUTO_PIN` is on by default and rewrites the field on every `pnpm install` with whatever pnpm the machine happens to run (the `+sha512…` suffix seen across the lt repos is Corepack's signature, not a human's). Repos installed on different machines therefore pinned different versions on their own, and Corepack refuses a workspace whose root and member disagree — which is exactly how `lt fullstack init` came to die on `This project is configured to use 11.5.1 of pnpm. Your current pnpm is v11.13.0`. Without the pin any pnpm 11.x works and no version needs bumping across repos ever again. `engines.pnpm: "^11.0.0"` documents the supported range (note: `engines` is advisory — pnpm only enforces it under `engineStrict`, which is unusable here because it applies to every transitive dependency, not just this package). The real guard is `--frozen-lockfile`, which catches the only case that actually hurts: a different pnpm major writing an incompatible lockfile format. CI now asks for the range (`pnpm/action-setup` with `version: 11`) instead of inheriting the pin.
- **`nuxt` peer dependency narrowed from `>=3.0.0` to `^4.0.0`.** The module is Nuxt-4-only — it is developed, tested and built against Nuxt 4, and `@nuxt/kit` resolves to 4.x — so `>=3.0.0` advertised a compatibility that was never real. Nuxt 3 projects were not silently working before; they were never supported. The declaration now matches the code. (Formally this narrows the contract; practically it turns a broken promise into an accurate one.)
- **`@nuxt/kit` is now `^4.0.0` instead of the exact pin `4.4.8`.** An exact pin on a library's runtime dependency forces a second `@nuxt/kit` copy into every consumer whose Nuxt version differs, and would require a release of this package for each Nuxt patch. The caret range lets the consumer's own kit dedupe. The lower bound is deliberately `4.0.0` and not the tested version: the module uses six long-stable kit APIs (`addComponent`, `addImports`, `addPlugin`, `addRouteMiddleware`, `createResolver`, `defineNuxtModule`), all present with identical signatures since 4.0.0 — verified by building a real consumer project against Nuxt 4.0.0 with kit pinned to 4.0.0. The tested version is documented by the exact `devDependencies` pins and the lockfile, which is what those are for.
- Dependency maintenance: `@nuxt/kit`/`@nuxt/schema`/`nuxt` aligned on 4.4.8, `better-auth` + `@better-auth/passkey` 1.6.13 → 1.6.23, `oxlint` 1.67 → 1.74, `oxfmt` 0.52 → 0.59, `@types/node` 25 → 26, plus patches for `vitest`, `@vitest/coverage-v8`, `vue-tsc`, `@playwright/test` and `happy-dom`. TypeScript stays on 5.9.3: TS 7 ships no programmatic API before 7.1, which `vue-tsc` requires.
- **All 11 pnpm `overrides` removed, with `pnpm audit` still clean.** Ten had become obsolete — the upstream packages ship the patched versions themselves. The eleventh (esbuild) was resolved by lifting the parent instead: `vite@7.3.6` widens its range and selects esbuild 0.28.1 on its own. The removed `esbuild@<0.28.1` override had in fact been harmful, forcing `mkdist`/`unbuild` three majors past their declared `^0.25.9` even though 0.25.x was never affected by the advisory.

### Added

- **`check` now guards the two blind spots that let the bugs above ship.** Both were invisible locally because the playground installs every devDependency and `check` never runs `prepack`:
  - `test/optional-peers.test.ts` — for every peer marked `optional: true`, a static **value** import into the bundle is only allowed if `module.ts` aliases the specifier onto a stub. Type-only imports (`@playwright/test`) and lazy `await import()` (`tus-js-client`) pass untouched — those are the correct patterns and stay the recommendation. Verified by removing the alias: the test goes red.
  - `pnpm run version:check` — fails when `src/module.ts` and `package.json` disagree, and `check` auto-repairs it via `version:sync` the same way it auto-fixes format/lint. Verified against drift, auto-fix, and a renamed export.
  - `pnpm run check:manifest` — asserts that every `files` pattern actually contributes files and that every `main`/`types`/`bin`/`exports` target is really in the tarball. Catches the silent case where a rename makes a `files` entry match nothing, or an `exports` subpath (`./lib`, `./testing`) points at an unpacked file — both of which only fail in the consumer.
- **`pnpm install --frozen-lockfile` is now the first step of `check`.** A lockfile that has drifted from package.json passes locally (node_modules already exists) and only fails in CI or on a consumer's fresh install. It also doubles as the pnpm-major guard described above.
- **`pnpm run check:consumer`** — packs the module, installs it into a throwaway Nuxt project with **only the non-optional peers**, and builds it. That is the exact scenario the passkey bug broke; it reproduces the original Rollup error when the alias is removed. It costs ~60s, so it runs in `release` rather than in `check`.

### Removed

- `@nuxt/devtools` from devDependencies — `nuxt` already ships it as a direct dependency at the same version.
- `eslint.config.mjs` — dead since the initial release: it imports `@nuxt/eslint-config`, which is not installed (the project uses oxlint/oxfmt), so the file threw `ERR_MODULE_NOT_FOUND` on any eslint run.
- `my-module: "latest"` from the playground — a template leftover referencing a real, unrelated npm package.

## [1.9.0] - 2026-07-15

### Fixed

- **`isAdmin` was permanently `false` against a nest-server backend.** The computed only checked Better-Auth's singular `role: 'admin'` (the admin-plugin shape). But `@lenne.tech/nest-server` registers `roles` as a *core* Better-Auth additionalField (`type: 'string[]'`, `defaultValue: []`) and issues users with `roles: ['admin']` and **no** singular `role` — so against a nest-server backend `isAdmin` was false for every user, real admins included, and the entire admin UI silently disappeared: no error, no warning, a `v-if="isAdmin"` block simply never rendered. `isAdmin` now accepts BOTH shapes: `role === 'admin'` OR `roles` containing `'admin'`. The `roles` read is `Array.isArray`-guarded, because the `lt-auth-state` cookie it reads is client-writable — a malformed value must degrade to `false` rather than throw inside the computed (`roles: 42`) or fail open via `String.prototype.includes` (a bare string `roles: 'superadmin'` would otherwise substring-match `'admin'`).

### Added

- **`LtUser.roles?: string[]`** — the multi-role shape, alongside the existing single-role `LtUser.role?: string`. Purely additive: `role` is untouched, so a Better-Auth admin-plugin backend behaves exactly as before.
- **`useLtAuth().hasRole(role)` / `.hasAnyRole(...roles)`** — guarded role checks that accept BOTH user shapes (Better-Auth `role` and nest-server `roles`), so consuming projects no longer hand-roll the unguarded `user.value?.roles?.includes(x)` — which is open to the same string-`roles` substring-confusion the guard prevents (`roles: 'superadmin'` must not grant `'admin'`). `isAdmin` is now defined as `hasRole('admin')`, so the union + `Array.isArray` guard live in exactly one place.

### Changed

- **`roles` is fail-closed on session merge.** `'roles'` joins the internal `AUTHZ_KEYS` (`banExpires`, `banReason`, `banned`, `emailVerified`, `role`, `roles`, `twoFactorEnabled`), so a cached `roles` array the session omits is dropped from the merge instead of kept — a backend-side admin revocation closes the admin UI on the next session re-validation rather than being masked by a stale array. This costs nothing for backends that never send `roles`: a key is only dropped when the cache carries it and the session omits it, so a `roles`-less backend is a no-op. And nest-server's `defaultValue: []` means its get-session returns `roles` for any user created under it, so the worst case is an honest `[]` (= not an admin), never a spurious drop.
- **Consumer-visible: a nest-server-backed app will now show admin UI where it previously showed none.** This is the fix, not a regression — those users always *were* admins (the backend authorized them as such; only the client-side check was blind), and frontend `isAdmin` gating was never the authorization boundary. If your project papered over the bug with its own `user.roles?.includes('admin')` check, that workaround is now redundant and can be retired. `isAdmin` remains a UX gate only — always enforce admin rights server-side.

### Tests

- Added `test/is-admin.test.ts`: both shapes (`roles: ['admin']` with no singular `role`, `'admin'` among several roles, `role: 'admin'` unchanged), the negatives (non-admin `roles`, empty `roles` array = nest-server's `defaultValue`, non-admin `role`, no user, neither field present), the malformed non-array `roles` guard and its fail-open twin (a bare string `roles`), case-sensitivity, runtime reactivity (promote/demote/logout), the `role`/`roles` union semantics, and the SSR scope (state resolved from the request `Cookie` header).
- Extended `test/merge-session-user.test.ts`: `roles` is dropped when the session omits it (fail-closed → admin UI closes), downgraded when the session sends a lesser array, emptied when the session sends `roles: []` (nest-server's full-demotion shape), kept when the session still grants admin (no spurious drop on re-validation), and the `role`-shape preservation twin for Better-Auth-admin-plugin consumers.

## [1.8.4] - 2026-07-13

### Fixed

- **A 401 no longer triggers a false logout for mislabeled permission errors.** The auth interceptor cleared the session and redirected to login on every 401. But a 401 from a domain endpoint is not proof of an expired session: backends may mislabel permission errors (authenticated user, missing right — semantically 403) as 401, which kicked a logged-in user out of the app over a mere missing right. `handleUnauthorized()` now verifies against `/get-session` before logging out: session alive → treat as a permission error, no logout; session dead → clear state + redirect (real expiry); probe undecided (API unreachable) → keep the user logged in (unreachable ≠ logged out). The probe is recursion-safe via the existing `isHandling401` guard, and an unverifiable probe never logs the user out.

  > **Correction (1.11.2):** the sentence that stood here — "so the change is fail-safe (worst case: a dead session is logged out one request late)" — was wrong, and stayed wrong for three releases. In JWT mode the failure ran the other way: the probe was sent without the session cookie, so it read *every* session as dead and the first mislabelled 401 ended it. The claim also credited a second recursion layer that did not exist (`isAuthEndpoint` never matched the probe URL). Both are fixed in 1.11.2; this note stays so the entry is not read at face value.

### Tests

- Added `test/auth-interceptor.test.ts`: covers all four 401 verdicts (session alive / empty session / session endpoint rejects / probe unreachable), plus the auth-endpoint skip and the unauthenticated no-op.

## [1.8.3] - 2026-07-11

### Fixed

- **Session re-validation no longer drops nest-server-only user fields.** `useLtAuth().validateSession()` (app init / hard reload) and the passkey get-session fallback overwrote the cached user with Better-Auth's get-session payload, which only carries Better-Auth-owned fields (id/email/name + registered additionalFields). Any nest-server-only field (e.g. custom preferences like `leadTableColumns`) was therefore wiped on every reload. Both call sites now route the session user through an id-guarded `mergeSessionUser()` that merges onto the cached user of the SAME identity, so those fields survive. A different / absent / id-less cached identity falls back to the session user verbatim, so one user's fields never leak onto another.

### Changed

- **Authorization fields stay fail-closed across the merge.** `role`, `banned`, `banExpires`, `banReason`, `emailVerified` and `twoFactorEnabled` always reflect the session: any of these the session omits is dropped from the merge result rather than kept, so a backend-side downgrade/revocation is never masked by a stale cached value. A project that adds its own nest-server-only authorization field must register it as a Better-Auth additionalField (so get-session returns it) or add it to the internal `AUTHZ_KEYS` list.
- **`setUser` warns (dev only) when the `lt-auth-state` cookie approaches the ~4 KB browser limit.** Because the merge now keeps nest-server-only fields across reloads, a project storing large preference blobs on the user object could push the cookie over the per-cookie limit, at which point the browser silently rejects the write and the next reload reads as a logout. A dev-mode `console.warn` above ~3.5 KB encoded surfaces this early. Keep the cached user lean — move large preference data off the user object and fetch it from an authenticated API.

### Tests

- Added `test/merge-session-user.test.ts`: the merge invariant through the public `validateSession()` (same-id merge, different-id no-leak, no-cache verbatim), the fail-closed AUTHZ-key behaviour (drop-on-omit + session-overwrite), the both-ids-absent guard, the pending-session wait branch, the empty-session branches, and the passkey get-session fallback call site.

## [1.8.2] - 2026-07-10

### Fixed

- **Restored `buildLtApiUrl` documentation.** A previously inserted comment block had been placed between `buildLtApiUrl`'s JSDoc and the function, orphaning the entire API doc (resolution strategy, deployment table, `@param`). The doc is re-attached and the function now carries its full JSDoc again.
- **Corrected the "no API URL configured" warning.** The message is now scope-specific: the client variant names the app-origin/404 consequence and asks only for `NUXT_PUBLIC_API_URL`; the SSR variant explains that relative paths never reach the backend and asks for `NUXT_API_URL` / `NUXT_PUBLIC_API_URL`. A browser is never told to set the server-only `NUXT_API_URL` (enforced by test). Each warning fires at most once per process/page load instead of on every render.

### Added

- **`lt-config-check` plugin.** Validates the resolved API URL once at app init (per SSR request, deduplicated) instead of relying on whichever code path builds the first URL. Shares a one-shot warning key with `buildLtApiUrl`, so a misconfigured app reports the problem exactly once. Auto-registered — no configuration.

### Changed

- **Extracted a pure `resolveLtApiBaseUrl()`** from `buildLtApiUrl`, and consolidated the two ad-hoc "warn once" flags (`_proxyFallbackWarned` and the missing-URL warnings) into a single shared `warnOnce()` helper backed by a bounded key set. Behaviour is unchanged; the URL builder is now side-effect-free and testable. New internal exports (`resolveLtApiBaseUrl`, `warnMissingLtApiUrl`, `resetLtWarnOnceState`, `LtApiUrlResolution`) are plumbing only — absent from the package barrels and auto-imports, marked `INTERNAL`.
- Corrected stale documentation that promised an implicit `http://localhost:3000` API fallback (README URL-resolution section, `LtAuthModuleOptions.baseURL` / `LtAuthClientConfig.baseURL` JSDoc). There is no such fallback — an unset URL keeps API paths relative to the app origin.

### Tests

- **Test infra:** the vitest `import.meta` shim previously hard-substituted `import.meta.server` to `false`, making every SSR branch unreachable from unit tests. It now reads `globalThis.__ltTestRenderScope` (new `test/stubs/render-scope.ts` helper), so SSR branches are testable; unset defaults to the client scope, preserving all existing tests.
- Added `test/api-url-warnings.test.ts` covering warn-once semantics, client/server scope separation, the reset hook, server fallback chain, proxy mode + explicit opt-out, trailing-slash stripping, swallow-on-error contracts, and the `lt-config-check` plugin wiring.

## [1.8.0] - 2026-06-03

### Fixed

- **Random logout / "session loss" via SSR cookie write.** The auth composable wrote a default `{ user: null }` `lt-auth-state` cookie during SSR. With a backend-set, domain-scoped auth-state cookie (e.g. a SAML callback using `Domain=<appHost>`), this host-only `{ user: null }` twin shadowed the real session, so SSR auth guards intermittently bounced perfectly valid sessions to the login page. SSR no longer emits a clearing cookie: `setUser` only persists a user-bearing state on the server, `clearUser` is client-only, and the composable resolves auth state from the raw request `Cookie` header instead.
- **Duplicate-tolerant auth-state read** (`resolveLtAuthState`): when a host-only and a domain-scoped `lt-auth-state` cookie disagree, the user-bearing one now wins instead of a stale `{ user: null }`. `getLtAuthMode`, `isLtAuthenticated`, `getLtJwtToken` and `setLtAuthMode` all use this read.
- `clearLtAuthCookies` now expires BOTH the host-only and the domain-scoped cookie slot, so no "logged out" twin lingers after logout.

### Added

- **Opt-in per-project cookie namespace** via `cookiePrefix` (`NUXT_PUBLIC_COOKIE_PREFIX` → `runtimeConfig.public.cookiePrefix`). When set, the auth cookies become `<prefix>-auth-state` / `<prefix>-jwt-token`, so several lenne.tech apps can run on a shared host (e.g. `localhost`, where cookies collide by host — not port) without reading each other's session ("ghost" user). Unset → the legacy `lt-auth-state` / `lt-jwt-token` names (**fully backward compatible** — no project's cookie name changes on upgrade). Mirror the value on the backend via the `COOKIE_PREFIX` env (`@lenne.tech/nest-server` matching release) so both sides agree on the name. The prefix is sanitised to valid cookie-name characters. NOTE: `storagePrefix` deliberately does **not** influence cookie names (it is a localStorage-namespacing concern; coupling it would silently rename cookies on upgrade).

### Tests

- Added `resolveLtAuthState` twin-resolution tests (prefer user-bearing, malformed, fallback, custom name), `cookiePrefix` resolution + sanitisation tests, and a `useRequestHeaders` test stub.

## [1.7.1] - 2026-05-31

### Fixed

- Six 1.7.0 public AI types were defined but unreachable via the package entry — they existed in `src/runtime/types/ai.ts` but were missing from the manually-maintained re-export block in `src/module.ts`, so `nuxt-module-builder` emitted a `dist/types.d.mts` without them. Consumers got `TS2614: Module '"@lenne.tech/nuxt-extensions"' has no exported member ...` for: `LtAiPrompt`, `LtAiEffectiveSlot`, `LtAiPlaceholder`, `LtAiPromptRunInput`, `UseLtAiPromptsReturn`, `UseLtAiPlaceholdersReturn`.
- `LtAiModuleOptions` was likewise defined in `src/runtime/types/module.ts` but missing from the runtime types barrel, so it was unreachable from `src/index.ts`.

### Changed

- **Root-cause fix.** Replaced the three hand-maintained type re-export lists in `src/module.ts`, `src/index.ts`, and the runtime barrel with a single source of truth: `src/runtime/types/index.ts` re-exports every public type, and both entry files forward via `export type * from './runtime/types'`. No new type can be added now and silently miss the public surface.
- Added `test/public-exports.test.ts`, a Vitest spec that diffs every `export interface | export type` in `src/runtime/types/*.ts` against the barrel and fails if a type is missing.

## [1.7.0] - 2026-05-30

### Added

- **AI assistant composables** for the `@lenne.tech/nest-server` AI module
  - `useLtAi()` — one-shot prompts + SSE streaming
  - `useLtAiChat()` — multi-turn conversation with budget summary + context-window utilization + confirmation gate, optional `maxMessages` cap, auto-`stop()` on component unmount
  - `useLtAiConnections()` — user self-service connection selection
  - `useLtAiUsage()` — token usage info per user / tenant
  - `useLtAiAdmin()` — admin CRUD (connections, preferences, budget limits, slots, prompt hints, interactions)
- **Slot-management composable extensions** (matching the nest-server tenant-scoped slot store)
  - `listEffectiveSlots()` — framework defaults + tenant overrides + custom rows with `isSystem` / `isOverride` flags
  - `resetSlot(id)` — delete a tenant override → framework default applies again
- **User-facing prompt composable** `useLtAiPrompts()` — owner-scoped CRUD for re-usable user prompts ("Vorlagen") with `scope: 'user'` (private) / `'tenant'` (public)
- **Placeholder registry composable** `useLtAiPlaceholders()` — loads `{{placeholder}}` definitions from the backend so editors render a dynamic helper sidebar without hard-coded names
- **Types** — `LtAiBudgetSummary` (with cumulative `usedTokens` at every scope incl. `'llm'`), `LtAiEffectiveSlot`, `LtAiPlaceholder`, `LtAiPrompt`, `LtAiPromptInput`, `LtAiPromptRunInput`, `LtAiSlot`, `LtAiSlotInput`

### Changed

- Chat composable `messages` ref is now `shallowReadonly` so child components can bind individual messages while preserving streaming reactivity
- `parseLtAiSseStream()` now accepts an optional `{ signal?: AbortSignal }` parameter and bails out on a single line larger than 1 MiB (guards against a misbehaving proxy that never emits a newline)
- `ltAiResponseError()` caps the extracted backend message at 1 KiB and types the resulting Error as `Error & { status: number }` so consumers can branch on HTTP status without re-parsing
- `ltAiRequest()` sends `Accept: application/json` on every request for deterministic content negotiation
- `package.json` declares `"sideEffects": false` so conservative bundlers tree-shake unused composables (notably when `ai.enabled: false`)

### Breaking

- **Pre-release AI builds only.** Projects that never installed a pre-release AI build aren't affected.
  - `useLtAiSnippets()` → `useLtAiPrompts()` (follows nest-server `Snippet → Prompt`)
  - Internal Slot/Template alignment (nest-server `Template → Slot`)
  - Rename map:
    - `useLtAiSnippets` → `useLtAiPrompts`
    - `LtAiPromptSnippet` → `LtAiPrompt`
    - `LtAiPromptSnippetInput` → `LtAiPromptInput` (CRUD input for `LtAiPrompt`)
    - `LtAiPromptTemplate` → `LtAiSlot`
    - `LtAiPromptTemplateInput` → `LtAiSlotInput`
    - `UseLtAiSnippetsReturn` → `UseLtAiPromptsReturn` (`snippets` ref → `prompts`)
  - **`LtAiPromptInput` (execution payload) → `LtAiPromptRunInput`.** The CRUD input for `LtAiPrompt` now owns the `LtAiPromptInput` name (`Entity + EntityInput` convention). The execution payload used by `useLtAi.prompt()` / `useLtAi.promptStream()` has been renamed to `LtAiPromptRunInput` to resolve the duplicate-interface declaration merge that silently produced an invalid public type.
  - **`LtAiBudgetSummary.usedTokens` semantics.** Now the running per-period total at every scope (previously per-request `promptTokens` under `scope: 'llm'`). Any UI that displayed `usedTokens` under the `'llm'` scope as a per-request value should be updated to read `promptTokens` instead.

## [1.1.0] - 2026-01-24

### Added

- **Playwright Testing Helpers**
  - New `/testing` export path for E2E test utilities
  - `createPlaywrightHelpers()` factory for auth-aware testing
  - Login/logout helpers with session management
  - Form filling and navigation utilities
  - API request helpers with authentication
  - Wait utilities for network and element states

- **Error Translation System**
  - `useLtErrorTranslation()` composable for translating API errors
  - Automatic i18n integration with fallback support
  - Configurable error mapping for backend error codes
  - Support for nested error structures

- **Enhanced Auth State Management**
  - Improved `useLtAuthClient()` with better reactivity
  - Extended auth state tracking with loading states
  - Better session refresh handling
  - Improved 2FA redirect flow

### Changed

- Added `@playwright/test` as optional peer dependency
- Enhanced `auth-interceptor.client.ts` with better error handling
- Added `check` npm script for full validation pipeline
- Added TypeScript type checking to release script

### Fixed

- Auth state synchronization issues
- Cookie/JWT mode switching edge cases

## [1.0.0] - 2026-01-24

### Added

- **Better-Auth Integration**
  - `useLtAuth()` composable with full authentication lifecycle management
  - `useLtAuthClient()` / `ltAuthClient` for direct Better-Auth client access
  - `createLtAuthClient()` factory for custom configurations
  - Cookie/JWT dual-mode authentication with automatic fallback
  - Password hashing (SHA256) for nest-server compatibility
  - Passkey/WebAuthn support for passwordless authentication
  - Two-Factor Authentication (2FA/TOTP) support
  - Auto-logout on 401 via auth-interceptor plugin

- **TUS File Upload**
  - `useLtTusUpload()` composable for resumable file uploads
  - Pause/resume functionality
  - Progress tracking with speed calculation
  - Parallel upload support
  - `useLtFile()` utility for file size formatting

- **Transition Components**
  - `<LtTransitionFade>` - Fade in/out animation
  - `<LtTransitionSlide>` - Slide animation
  - `<LtTransitionSlideBottom>` - Slide from bottom
  - `<LtTransitionSlideRevert>` - Reversed slide
  - `<LtTransitionFadeScale>` - Fade with scale effect

- **Utility Functions**
  - `useLtShare()` - Web Share API with clipboard fallback
  - `tw()` - Tailwind CSS template literal helper
  - `ltSha256()` - SHA256 hashing utility
  - `ltArrayBufferToBase64Url()` / `ltBase64UrlToUint8Array()` - WebAuthn crypto utilities

- **i18n Support**
  - English and German translations included
  - Graceful degradation without @nuxtjs/i18n
  - German fallback for single-language projects

- **TypeScript Support**
  - Full type definitions for all exports
  - Auto-imports via Nuxt module system
  - Module augmentation for nuxt.config.ts

### Configuration Options

```typescript
ltExtensions: {
  auth: {
    enabled: true,
    baseURL: '',
    basePath: '/iam',
    loginPath: '/auth/login',
    twoFactorRedirectPath: '/auth/2fa',
    enableAdmin: true,
    enableTwoFactor: true,
    enablePasskey: true,
    interceptor: {
      enabled: true,
      publicPaths: [],
    },
  },
  tus: {
    defaultEndpoint: '/files/upload',
    defaultChunkSize: 5242880, // 5MB
  },
  i18n: {
    autoMerge: true,
  },
}
```

### Compatibility

- Nuxt 3.x and 4.x
- Vue 3.x
- @lenne.tech/nest-server backend
- better-auth ^1.0.0
- tus-js-client ^4.0.0 (optional)
- @better-auth/passkey ^1.0.0 (optional)

[1.1.0]: https://github.com/lenneTech/nuxt-extensions/releases/tag/1.1.0
[1.0.0]: https://github.com/lenneTech/nuxt-extensions/releases/tag/1.0.0
