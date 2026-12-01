import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `ltExtensions.tenant` is opt-in, and its resolved form must reach the public runtime config.
 *
 * `ltAuthFetch`, TUS uploads and `useLtAuth().signOut()` read `ltExtensions.tenant` from the runtime
 * config. If the module stopped forwarding it, nothing would fail: every request would simply go out
 * without the tenant, and nest-server would answer from the user's whole tenant set instead of the
 * selected one. An app without the option must get neither the composable nor the `$fetch` wrapper.
 * The module setup is not executable in a unit test, so this pins the source, like
 * `sync-module-options.test.ts`.
 */

const moduleSource = readFileSync(resolve(process.cwd(), 'src/module.ts'), 'utf8');

describe('tenant module options', () => {
  it('resolves the option outside the defu-merged defaults', () => {
    expect(moduleSource).toMatch(/const tenant = resolveLtTenantOptions\(options\.tenant\);/);
    expect(moduleSource).not.toMatch(/defaultOptions[\s\S]*?\btenant:[\s\S]*?\n};/);
  });

  it('forwards the resolved option into the public runtime config', () => {
    expect(moduleSource).toMatch(/enabled: resolvedOptions\.sync\?\.enabled \?\? false,\s*\},\s*tenant,\s*tus: \{/);
  });

  it('adds the composable and the $fetch plugin only when enabled', () => {
    expect(moduleSource).toMatch(/if \(tenant\.enabled\) \{\s*addImports\(\[\{ name: 'useLtTenant'[^\n]*\n\s*addPlugin\(resolve\('\.\/runtime\/plugins\/tenant-header\.client'\)\);/);
    expect(moduleSource.match(/useLtTenant/g)).toHaveLength(1);
    expect(moduleSource.match(/tenant-header\.client/g)).toHaveLength(1);
  });
});
