#!/usr/bin/env node
/**
 * Consumer smoke test: pack the module, install the tarball into a throwaway
 * Nuxt project, and build it.
 *
 * WHY this exists — the repo's own checks are blind to a whole class of bugs:
 *   - the playground installs EVERY devDependency, so an optional peer that is
 *     really mandatory (a static value import) always resolves there;
 *   - `check` never runs `prepack`, so a broken prepack step goes unnoticed;
 *   - nothing verifies `files` / `exports`, so a missing entry only surfaces
 *     after publishing.
 *
 * Two real bugs shipped past a green `check` this way (see CHANGELOG 1.9.1):
 * the `@better-auth/passkey` optional peer broke every consumer build, and
 * `sync-module-version` silently froze `meta.version` at 1.5.2.
 *
 * The consumer installs ONLY the non-optional peers — that is the whole point:
 * it reproduces a project that does not want passkeys, TUS uploads or Playwright.
 *
 * Not part of `check` (it costs ~1-2 min of install + build). It runs in
 * `release` and CI, where that price buys a guarantee the fast guards cannot.
 *
 * Usage: node scripts/check-consumer-build.mjs [--keep]
 *   --keep  leave the temp project in place for inspection
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { get } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";

import { describeCommandFailure, runCommandSync } from "./lib/run-command.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KEEP = process.argv.includes("--keep");
const started = Date.now();

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const optional = pkg.peerDependenciesMeta ?? {};

// Only the peers a consumer MUST install. Optional ones are deliberately left
// out — installing them would hide exactly the bug this test exists for.
const requiredPeers = Object.entries(pkg.peerDependencies ?? {})
  .filter(([name]) => optional[name]?.optional !== true)
  .map(([name]) => name);

const omitted = Object.keys(optional).filter((name) => optional[name]?.optional === true);

// `.invalid` never resolves (RFC 6761), so the SSR request to it fails at once instead of hanging.
const SSR_INTERNAL_HOST = "api.lt-consumer-internal.invalid:3000";
const SSR_PUBLIC_API = "https://api.example.com";

/** A TCP port that was free a moment ago, on the loopback interface. */
function freePort() {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolvePort(port));
    });
  });
}

/**
 * Start the built Nitro server of the consumer with an internal NUXT_API_URL and a public
 * NUXT_PUBLIC_API_URL, fetch `/`, run `inspect` against it, stop the server. Gives up after 30 s.
 */
async function renderOnBuiltServer(projectDir, inspect) {
  const port = await freePort();
  const server = spawn(process.execPath, [join(projectDir, ".output", "server", "index.mjs")], {
    cwd: projectDir,
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      NITRO_HOST: "127.0.0.1",
      NITRO_PORT: String(port),
      NUXT_API_URL: `http://${SSR_INTERNAL_HOST}`,
      NUXT_PUBLIC_API_URL: SSR_PUBLIC_API,
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (chunk) => (log += chunk));
  server.stderr.on("data", (chunk) => (log += chunk));
  try {
    const deadline = Date.now() + 30_000;
    let lastError;
    while (Date.now() < deadline) {
      if (server.exitCode !== null) {
        return { html: "", log, status: `exit ${server.exitCode} (the server stopped)` };
      }
      try {
        const response = await fetch(`http://127.0.0.1:${port}/`);
        const html = await response.text();
        return { html, log, problems: await inspect(`http://127.0.0.1:${port}`, html), status: response.status };
      } catch (error) {
        lastError = error;
        await new Promise((wait) => setTimeout(wait, 250));
      }
    }
    return { html: "", log, status: `no answer within 30 s (${lastError?.message ?? "unknown"})` };
  } finally {
    server.kill();
  }
}

/** The status, headers and raw (undecoded) body of a request; `fetch` would decode it. */
function rawGet(url, headers = {}) {
  return new Promise((resolveResponse, reject) => {
    get(url, { headers }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () =>
        resolveResponse({ body: Buffer.concat(chunks), headers: response.headers, status: response.statusCode }),
      );
    }).on("error", reject);
  });
}

/**
 * Compression on the real server. The unit tests call the plugin directly; only this shows that the
 * module registers it in a build, that Nitro runs it, and that the built files were compressed.
 */
async function compressionProblems(origin, html) {
  const problems = [];
  const accept = { "accept-encoding": "br, gzip" };
  const expect = (label, response, encoding) => {
    if (response.headers["content-encoding"] !== encoding) {
      problems.push(`${label}: content-encoding ${response.headers["content-encoding"]}, expected ${encoding}`);
    }
  };

  const page = await rawGet(`${origin}/`, accept);
  expect("public page", page, "br");
  if (page.headers["content-encoding"] === "br" && !brotliDecompressSync(page.body).toString("utf8").includes("smoke")) {
    problems.push("public page: the decoded body is not the page");
  }
  expect("public page, gzip only", await rawGet(`${origin}/`, { "accept-encoding": "gzip, br;q=0" }), "gzip");
  expect("cached page (swr), first request", await rawGet(`${origin}/?cached`, accept), "br");
  expect("cached page (swr), from the cache", await rawGet(`${origin}/?cached`, accept), "br");
  // BREACH: nothing that belongs to a visitor
  expect("page for a signed-in visitor", await rawGet(`${origin}/`, { ...accept, cookie: "iam.session_token=x" }), undefined);
  expect("page with a token in the link", await rawGet(`${origin}/?token=x`, accept), undefined);

  // A server route that fetches a page of its own app reads the body as text, without decoding it
  const embedded = await rawGet(`${origin}/embed`, accept);
  if (!embedded.body.toString("utf8").includes("smoke")) {
    problems.push(`internal request: the page arrived as ${JSON.stringify(embedded.body.toString("utf8").slice(0, 80))}`);
  }

  // The error page is rendered through an internal request too
  const failed = await rawGet(`${origin}/?fail`, { ...accept, accept: "text/html" });
  if (failed.status !== 418 || !failed.body.toString("utf8").includes("<html")) {
    problems.push(`error page: status ${failed.status}, body ${JSON.stringify(failed.body.toString("utf8").slice(0, 80))}`);
  }

  const script = /\/_nuxt\/[\w-]+\.js/.exec(html)?.[0];
  if (script) expect(`built file ${script}`, await rawGet(`${origin}${script}`, accept), "br");
  else problems.push("no built script found in the HTML");
  return problems;
}

function run(cmd, args, cwd, label) {
  try {
    return runCommandSync(cmd, args, { cwd, maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    console.error(`\n✗ ${label} failed\n`);
    console.error(describeCommandFailure(error, 30));
    process.exit(1);
  }
}

console.log(`[consumer-build] required peers: ${requiredPeers.join(", ") || "(none)"}`);
console.log(`[consumer-build] deliberately NOT installed: ${omitted.join(", ") || "(none)"}`);

// `npm pack` runs prepack — so this also covers the version sync + module build.
// Derive the filename instead of parsing `--json`: prepack writes to stdout too,
// so the JSON arrives mixed in with the build output.
console.log("[consumer-build] packing…");
run("npm", ["pack", "--pack-destination", tmpdir()], ROOT, "npm pack");
const tarball = join(tmpdir(), `${pkg.name.replace(/^@/, "").replace("/", "-")}-${pkg.version}.tgz`);
if (!existsSync(tarball)) {
  console.error(`✗ expected tarball not found: ${tarball}`);
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), "lt-consumer-"));
try {
  // Pin the peers to the versions this repo develops against, so a failure here
  // is about the packed module and not about resolving some unrelated range.
  const deps = { [pkg.name]: `file:${tarball}` };
  for (const peer of requiredPeers) {
    const dev = pkg.devDependencies?.[peer];
    if (!dev) {
      console.error(`✗ required peer "${peer}" has no devDependency to pin against`);
      process.exit(1);
    }
    deps[peer] = dev;
  }

  // vue-tsc + typescript must live IN the consumer project: vue-tsc resolves
  // typescript relative to itself, so an npx-fetched copy cannot see the consumer's.
  const devDeps = {
    typescript: pkg.devDependencies?.typescript,
    "vue-tsc": pkg.devDependencies?.["vue-tsc"],
  };
  for (const [name, version] of Object.entries(devDeps)) {
    if (!version) {
      console.error(`\u2717 "${name}" has no devDependency to pin the consumer typecheck against`);
      process.exit(1);
    }
  }

  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify(
      { name: "lt-consumer-smoke", private: true, type: "module", dependencies: deps, devDependencies: devDeps },
      null,
      2,
    ),
  );
  writeFileSync(
    join(dir, "nuxt.config.ts"),
    `export default defineNuxtConfig({ modules: ['${pkg.name}'], ltExtensions: { auth: { enabled: true }, ai: { enabled: true } }, routeRules: { '/': { swr: 60 } } })\n`,
  );
  // Asks its own app for a page with an Accept-Encoding, as a route that copies the headers does
  mkdirSync(join(dir, "server", "routes"), { recursive: true });
  writeFileSync(
    join(dir, "server", "routes", "embed.get.ts"),
    "import { defineEventHandler } from 'h3';\n\nexport default defineEventHandler(async (event) => (await event.fetch('/?embed', { headers: { 'accept-encoding': 'br' } })).text());\n",
  );
  // Rendered by the built server below with an internal NUXT_API_URL (see renderOnBuiltServer):
  // every API URL this page puts into HTML must carry the public address. The AI status request
  // goes to the unreachable internal address on purpose, so its failure lands in the SSR payload.
  writeFileSync(
    join(dir, "app.vue"),
    [
      '<script setup lang="ts">',
      "// From #imports, which holds exactly what the module registered: the typecheck below only",
      "// sees the files it includes, not the global auto-import declarations.",
      "import { buildLtPublicApiUrl, createError, useLtAiStatus, useLtFile, useRoute } from '#imports';",
      "",
      "const file = useLtFile();",
      "const avatar = buildLtPublicApiUrl('/users/1/avatar');",
      "await useLtAiStatus().load();",
      "if ('fail' in useRoute().query) throw createError({ fatal: true, statusCode: 418 });",
      "</script>",
      "",
      "<template>",
      "  <div>",
      "    <img alt=\"\" :src=\"file.getFileUrl('abc')\">",
      "    <a :href=\"file.getDownloadUrl('abc', 'report.pdf')\">download</a>",
      '    <img alt="" :src="avatar">',
      "    <img alt=\"\" :src=\"file.getImageUrl('abc', 600)\" :srcset=\"file.getImageSrcset('abc')\">",
      // Above the size from which a page is compressed (1 KB)
      '    <p>{{ "filler ".repeat(300) }}</p>',
      "    <span>smoke</span>",
      "  </div>",
      "</template>",
      "",
    ].join("\n"),
  );

  // A consumer that USES the auth client the way real projects do, so the packed
  // TYPES are exercised and not just the packed runtime.
  //
  // Why this exists: 1.15.0 shipped a type-only regression that every gate here
  // was blind to. `check` was 10/10 green and `nuxt build` below succeeded, while
  // the starter's `typecheck` went from 0 to 14 errors on the same code. The cause
  // was narrowing the auth wrappers' `options` parameter from `any` to `unknown`:
  // better-auth derives each action's RETURN type from that generic, so the
  // concrete `{ data, error }` union collapsed to `Promise<unknown>` and every
  // `const { data, error } = await authClient.…()` in a consumer stopped compiling.
  //
  // Building proves the module runs. Only typechecking proves it is still usable.
  //
  // KNOWN LIMIT: these assertions catch a type going USELESS (`unknown`, or newly
  // `| undefined`). They do NOT catch a return type narrowing from one concrete
  // union to a different, smaller concrete union — measured: the 1.15.0 regression
  // also narrowed signIn/changePassword returns that way, and only the five checks
  // below fired. Comparing the packed .d.ts against the previous release is what
  // would close that gap; this is the cheap 80%.
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({ extends: "./.nuxt/tsconfig.json", include: ["consumer-types.ts", "app.vue"] }, null, 2),
  );
  writeFileSync(
    join(dir, "consumer-types.ts"),
    [
      "// Compiled, never executed. Type-level assertions only — deliberately NOT",
      "// mimicked API calls, because guessing better-auth's exact response shapes",
      "// makes the fixture fail for reasons that have nothing to do with a regression.",
      "// What matters is that the packed types stay USABLE, and that is checkable directly.",
      `import { createLtAuthClient } from '${pkg.name}/lib';`,
      "",
      "type Fail<M extends string> = { REGRESSION: M };",
      "// `any` satisfies BOTH `unknown extends T` and `undefined extends T`, so the",
      "// naive checks below would flag the pre-1.15.0 baseline (which is `any` here).",
      "// This is the standard discriminator: only `any` absorbs the `1 & T` intersection.",
      "type IsAny<T> = 0 extends 1 & T ? true : false;",
      "// `any` is permitted: it is the historical shape and it stays usable for consumers.",
      "// What must never appear is a type that is concrete AND useless.",
      "type NotUnknown<T, M extends string> = IsAny<T> extends true ? true : unknown extends T ? Fail<M> : true;",
      "type Defined<T, M extends string> = IsAny<T> extends true ? true : undefined extends T ? Fail<M> : true;",
      "",
      "const authClient = createLtAuthClient({ baseURL: 'http://localhost:3000' });",
      "type C = typeof authClient;",
      "// `Ret` must special-case `any` as well: inferring `R` out of `any` yields",
      "// `unknown`, which would make every `any`-typed action look like a regression.",
      "type Ret<F> = IsAny<F> extends true ? any : F extends (...a: never[]) => infer R ? Awaited<R> : Fail<'not callable'>;",
      "",
      "// Return types must stay concrete. In 1.15.0 they collapsed to `Promise<unknown>`",
      "// because the wrappers' `options` parameter was narrowed from `any` to `unknown`,",
      "// and better-auth derives each action's return type from that generic. Every",
      "// `const { data, error } = await authClient.…()` in a consumer stopped compiling.",
      "export const _r1: NotUnknown<Ret<C['changePassword']>, 'changePassword return collapsed to unknown'> = true;",
      "export const _r2: NotUnknown<Ret<C['resetPassword']>, 'resetPassword return collapsed to unknown'> = true;",
      "export const _r3: NotUnknown<Ret<C['signIn']['email']>, 'signIn.email return collapsed to unknown'> = true;",
      "export const _r4: NotUnknown<Ret<C['signUp']['email']>, 'signUp.email return collapsed to unknown'> = true;",
      "",
      "// Plugin surfaces must stay reachable without the consumer narrowing them first.",
      "// In 1.15.0 these became `| undefined`, producing TS18048/TS2722 at every call site.",
      "export const _p1: Defined<C['passkey'], 'authClient.passkey became optional'> = true;",
      "export const _p2: Defined<C['admin'], 'authClient.admin became optional'> = true;",
      "export const _p3: Defined<C['twoFactor']['verifyTotp'], 'twoFactor.verifyTotp became optional'> = true;",
      "export const _p4: Defined<C['twoFactor']['verifyBackupCode'], 'twoFactor.verifyBackupCode became optional'> = true;",
      "export const _p5: NotUnknown<Ret<C['twoFactor']['enable']>, 'twoFactor.enable return collapsed to unknown'> = true;",
      "",
      "// PARAMETERS must stay callable with the shapes real projects hold, not only with",
      "// fresh object literals. 1.16.0 widened these params with `& Record<string, unknown>`",
      "// to let options like `revokeOtherSessions` through — and TypeScript gives a `type`",
      "// alias an implicit index signature but an `interface` deliberately none, so an",
      "// interface-typed variable or a `Ref<Form>.value` stopped compiling. That is the",
      "// `app/interfaces/*.interface.ts` convention the starters are built on.",
      "//",
      "// The return-type checks above could not see it: they only look at what comes back.",
      "// This is the second half, and it is asserted against the PACKED types, where the",
      "// in-repo `auth-types.test-d.ts` only sees `src/`.",
      "//",
      "// Never called — the compiler checks the body regardless, which is the whole point.",
      "interface PasswordForm { currentPassword: string; newPassword: string }",
      "interface ResetForm { newPassword: string; token: string }",
      "interface SignInForm { email: string; password: string }",
      "interface TwoFactorForm { password: string }",
      "declare const twoFactorForm: TwoFactorForm;",
      "declare const passwordForm: PasswordForm;",
      "declare const resetForm: ResetForm;",
      "declare const signInForm: SignInForm;",
      "declare const reactiveForm: { value: PasswordForm };",
      "async function _callerShapes() {",
      "  await authClient.changePassword(passwordForm);",
      "  await authClient.changePassword(reactiveForm.value);",
      "  await authClient.resetPassword(resetForm);",
      "  await authClient.signIn.email(signInForm);",
      "  // The option this release exists to forward — a signature that closes again fails here.",
      "  await authClient.changePassword({ currentPassword: 'a', newPassword: 'b', revokeOtherSessions: true });",
      "  // The surfaces a consumer reaches through `useLtAuthClient()` because the composable",
      "  // carries no equivalent. The starters call all three, so they get the same guarantee.",
      "  await authClient.twoFactor.disable(twoFactorForm);",
      "  await authClient.twoFactor.enable(twoFactorForm);",
      "  await authClient.twoFactor.generateBackupCodes(twoFactorForm);",
      "  // `method` and `issuer` were dropped by the old whitelist — this is the shipped defect.",
      "  await authClient.twoFactor.enable({ password: 'a', method: 'otp', issuer: 'Example' });",
      "}",
      "export type _CallerShapes = typeof _callerShapes;",
      "",
    ].join("\n"),
  );

  console.log("[consumer-build] installing…");
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], dir, "npm install");

  console.log("[consumer-build] building…");
  const out = run("npx", ["nuxt", "build"], dir, "nuxt build");

  console.log("[consumer-build] typechecking the consumer against the packed types…");
  run("npx", ["vue-tsc", "--noEmit", "-p", "tsconfig.json"], dir, "consumer typecheck");

  // A build can "succeed" while the module silently did nothing — assert it ran.
  if (!out.includes(pkg.name)) {
    console.error(`✗ the packed module never announced itself during the build — is it registered?`);
    process.exit(1);
  }

  // The table and the dialog cost nothing where nobody uses them: this app does not, so no trace of
  // their texts may be in what the browser loads. A plugin importing one of them would put it there.
  const publicDir = join(dir, ".output", "public", "_nuxt");
  const bundled = readdirSync(publicDir)
    .filter((file) => file.endsWith(".js"))
    .filter((file) => /lt\.(?:list|confirm)\./.test(readFileSync(join(publicDir, file), "utf8")));
  if (bundled.length > 0) {
    console.error(`✗ unused list or confirm code is in the browser bundle: ${bundled.join(", ")}`);
    process.exit(1);
  }

  // The server-only API address must never reach the HTML. During SSR `buildLtApiUrl()` returns
  // NUXT_API_URL, in a cluster an internal address; a project that built image `src` with it
  // shipped `http://api:3000/...` to every visitor, broken in production only (2026-11-11).
  // test/ssr-api-url-in-html.test.ts covers the same in `check`; this renders through a real server.
  console.log("[consumer-build] rendering the page on the built server with an internal NUXT_API_URL…");
  const { status, html, log, problems = [] } = await renderOnBuiltServer(dir, compressionProblems);
  if (status !== 200) problems.push(`the page answered ${status}, expected 200`);
  if (html.includes(SSR_INTERNAL_HOST)) {
    const at = html.indexOf(SSR_INTERNAL_HOST);
    problems.push(`the HTML contains the server-only NUXT_API_URL: …${html.slice(Math.max(0, at - 80), at + 80)}…`);
  }
  for (const expected of [`${SSR_PUBLIC_API}/files/id/abc`, `${SSR_PUBLIC_API}/users/1/avatar`, `${SSR_PUBLIC_API}/files/id/abc?w=640`]) {
    if (!html.includes(expected)) problems.push(`the HTML lacks the public URL ${expected}`);
  }
  if (problems.length > 0) {
    console.error(`✗ server-rendered HTML:\n  - ${problems.join("\n  - ")}\n\nserver output:\n${log.slice(-2000)}`);
    process.exitCode = 1;
  } else {
    console.log(`\n✓ consumer build passed (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  }
} finally {
  rmSync(tarball, { force: true });
  if (KEEP) console.log(`[consumer-build] kept: ${dir}`);
  else rmSync(dir, { force: true, recursive: true });
}
