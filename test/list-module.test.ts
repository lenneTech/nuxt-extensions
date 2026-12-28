/**
 * @vitest-environment node
 *
 * Which file `<LtDataTable>` is, in a real Nuxt instance (no build). Nuxt UI is an optional peer, and
 * below 4.13 its table has no keyboard access to rows: the name then belongs to a component that says so.
 */
import type { Component } from '@nuxt/schema';

import { defineNuxtModule, loadNuxt } from '@nuxt/kit';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const buildDir = mkdtempSync(join(tmpdir(), 'lt-list-module-'));
afterAll(() => rmSync(buildDir, { force: true, recursive: true }));

const own = resolve(import.meta.dirname, '../src/module.ts');
const nuxtUi = (version: string) => defineNuxtModule({ meta: { name: '@nuxt/ui', version }, setup() {} });

async function tableFile(modules: unknown[]): Promise<{ file: string | undefined; global: unknown }> {
  const nuxt = await loadNuxt({ cwd: resolve(import.meta.dirname, '..'), overrides: { buildDir, modules, telemetry: false } as never, ready: false });
  try {
    await nuxt.ready();
    const components: Component[] = [];
    await nuxt.callHook('components:extend', components);
    const table = components.find((component) => component.pascalName === 'LtDataTable');
    return { file: table && basename(table.filePath), global: table?.global };
  } finally {
    await nuxt.close();
  }
}

describe('<LtDataTable> as the module registers it', { timeout: 60_000 }, () => {
  it.each([
    ['Nuxt UI 4.13', [nuxtUi('4.13.0'), own], 'LtDataTable.vue'],
    ['the real Nuxt UI, listed after this module', [own, '@nuxt/ui'], 'LtDataTable.vue'],
    ['Nuxt UI 4.12', [nuxtUi('4.12.9'), own], 'LtDataTableUnavailable.vue'],
    ['no Nuxt UI', [own], 'LtDataTableUnavailable.vue'],
  ])('%s', async (_name, modules, file) => {
    // Not global: a global component is in the bundle of every app, used or not
    expect(await tableFile(modules)).toEqual({ file, global: false });
  });
});
