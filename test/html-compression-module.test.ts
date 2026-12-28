/**
 * @vitest-environment node
 *
 * What the module hands to Nitro for the compression, in a real Nuxt instance (no build).
 *
 * `html-compression.test.ts` tests the rules and the plugin with a configuration set by hand, and
 * `check:consumer` builds the default options only. Without this file the project's own settings could
 * get lost on the way unseen: a page it named in `excludePaths` would be compressed.
 */
import { loadNuxt } from '@nuxt/kit';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const buildDir = mkdtempSync(join(tmpdir(), 'lt-html-compression-'));
afterAll(() => rmSync(buildDir, { force: true, recursive: true }));

interface NitroOptions {
  compressPublicAssets: unknown;
  plugins: string[];
  runtimeConfig: { ltExtensions?: { htmlCompression?: unknown }; public: Record<string, unknown> };
}

/** The options Nitro would build a project with. */
async function nitroOptions(project: { ltExtensions?: Record<string, unknown>; nitro?: Record<string, unknown> }) {
  const nuxt = await loadNuxt({
    cwd: resolve(import.meta.dirname, '..'),
    dev: false,
    overrides: { buildDir, modules: [resolve(import.meta.dirname, '../src/module.ts')], telemetry: false, ...project } as never,
    ready: false,
  });
  try {
    await nuxt.ready();
    const options = (nuxt as unknown as { _nitro: { options: NitroOptions } })._nitro.options;
    return {
      assets: options.compressPublicAssets,
      config: options.runtimeConfig.ltExtensions?.htmlCompression,
      plugin: options.plugins.some((plugin) => plugin.includes('html-compression')),
      publicConfig: JSON.stringify(options.runtimeConfig.public),
    };
  } finally {
    await nuxt.close();
  }
}

describe('compression set up by the module', { timeout: 60_000 }, () => {
  it('is on by default on a Node server, for pages and built files', async () => {
    const options = await nitroOptions({ nitro: { preset: 'node-server' } });
    expect(options).toMatchObject({ assets: { brotli: true, gzip: true }, config: { enabled: true, excludePaths: [] }, plugin: true });
  });

  it('hands the areas the project excludes to the server, and to the server only', async () => {
    const options = await nitroOptions({ ltExtensions: { htmlCompression: { excludePaths: ['/account'] } }, nitro: { preset: 'node-server' } });
    expect(options.config).toEqual({ enabled: true, excludePaths: ['/account'] });
    expect(options.publicConfig).not.toContain('/account');
  });

  it.each([false, { gzip: true }])('keeps nitro.compressPublicAssets %o of the project', async (compressPublicAssets) => {
    const options = await nitroOptions({ nitro: { compressPublicAssets, preset: 'node-server' } });
    expect(options.assets).toEqual(compressPublicAssets);
  });

  it('leaves the plugin out when the project turns it off', async () => {
    const options = await nitroOptions({ ltExtensions: { htmlCompression: { enabled: false } }, nitro: { preset: 'node-server' } });
    expect(options.plugin).toBe(false);
  });

  it('adds nothing on a platform that compresses itself', async () => {
    const options = await nitroOptions({ nitro: { preset: 'vercel' } });
    expect(options.plugin).toBe(false);
    expect(options.assets).toBeFalsy();
  });
});
