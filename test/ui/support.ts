import UApp from '@nuxt/ui/components/App.vue';
import { useOverlay } from '@nuxt/ui/composables/useOverlay';
import { createApp, h, nextTick, type Component } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router';

import { setTestApp } from './imports';

let unmount: (() => void) | undefined;

/** Mounts pages in a real app with `<UApp>`, as a project does */
export async function mount(pages: Record<string, Component>, options: { appConfig?: Record<string, unknown>; path?: string } = {}): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: Object.entries(pages).map(([path, component]) => ({ component, path })) });
  const app = createApp({ render: () => h(UApp, null, { default: () => h(RouterView) }) });
  app.use(router);
  setTestApp(app, options.appConfig ?? {});
  const host = document.createElement('div');
  document.body.append(host);
  await router.push(options.path ?? '/');
  app.mount(host);
  unmount = () => {
    app.unmount();
    document.body.innerHTML = '';
  };
  await settle();
  return router;
}

export function cleanup(): void {
  // Shared by all apps of this process; a page load would start without them
  useOverlay().overlays.splice(0);
  unmount?.();
  unmount = undefined;
}

/** Lets lazy imports, renders and closing animations finish */
export async function settle(ms = 30): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  await nextTick();
}

export async function until<T>(read: () => null | T | undefined): Promise<T> {
  // Up to 8 s: the first question loads Nuxt UI, which takes longer on a busy machine
  for (let attempt = 0; attempt < 800; attempt++) {
    const value = read();
    if (value) return value;
    await settle(10);
  }
  throw new Error(`Never appeared: ${read.toString()}\n${document.body.innerHTML.slice(0, 2000)}`);
}

export const all = (selector: string, root: ParentNode = document): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];
export const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

export function button(name: string, root: ParentNode = document): HTMLButtonElement {
  const found = all('button', root).find((candidate) => (candidate.getAttribute('aria-label') ?? text(candidate)) === name);
  if (!found) throw new Error(`No button "${name}": ${all('button', root).map(text).join(' | ')}`);
  return found as HTMLButtonElement;
}

export async function type(input: HTMLInputElement, value: string): Promise<void> {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}
