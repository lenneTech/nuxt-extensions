/**
 * `#imports` for `test/ui`: Nuxt UI's own stand-in for a Vue app, a real vue-router, and the few Nuxt
 * functions this module adds on top. `mount()` in `support.ts` sets the app up.
 */
import type { App } from 'vue';

import { useRouter } from 'vue-router';

import { useAppConfig } from '../../node_modules/@nuxt/ui/dist/runtime/vue/stubs/vue-router.js';

export * from '../../node_modules/@nuxt/ui/dist/runtime/vue/stubs/vue-router.js';
export { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';

let vueApp: App | undefined;

export function setTestApp(app: App, config: Record<string, unknown>): void {
  vueApp = app;
  Object.assign(useAppConfig(), { ltConfirm: undefined, ltList: undefined, ...config });
}

const nuxtApp = {
  hook: () => () => {},
  isHydrating: false,
  payload: {},
  runWithContext: <T>(fn: () => T): T => vueApp!.runWithContext(fn),
};
export const useNuxtApp = () => nuxtApp;
export const navigateTo = (to: string) => vueApp!.runWithContext(() => useRouter()).push(to);
