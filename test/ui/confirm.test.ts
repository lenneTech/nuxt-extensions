/**
 * `useLtConfirm()` and `useLtUnsavedChanges()` with the real modal and a real router. The one promise
 * that counts: input leaves only when it was saved or given up. `useLtConfirmLeave()` asks for all of them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, reactive, ref } from 'vue';
import { RouterView } from 'vue-router';

import type { LtConfirmOptions, LtUnsavedChangesOptions, UseLtUnsavedChangesReturn } from '../../src/runtime/types/confirm';

import { useLtConfirm } from '../../src/runtime/composables/use-lt-confirm';
import { useLtConfirmLeave } from '../../src/runtime/composables/use-lt-confirm-leave';
import { useLtUnsavedChanges } from '../../src/runtime/composables/use-lt-unsaved-changes';
import { all, button, cleanup, mount, settle, text, type, until } from './support';

const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]');
const other = { render: () => h('h1', 'Other') };

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useLtConfirm', () => {
  async function ask(options: LtConfirmOptions, appConfig?: Record<string, unknown>) {
    let confirm: ReturnType<typeof useLtConfirm>;
    const page = defineComponent({
      setup() {
        confirm = useLtConfirm();
        return () => h('main');
      },
    });
    const router = await mount({ '/': page, '/other': other }, { appConfig });
    const answer = confirm!(options);
    return { answer, dialog: await until(dialog), router };
  }

  it('is named and described for a screen reader', async () => {
    const { dialog: element } = await ask({ description: 'For good.', title: 'Delete?' });
    expect(text(document.getElementById(element.getAttribute('aria-labelledby')!))).toBe('Delete?');
    expect(text(document.getElementById(element.getAttribute('aria-describedby')!))).toBe('For good.');
  });

  it('answers true only for the confirming button', async () => {
    const first = await ask({ title: 'Go?' });
    button('Bestätigen').click();
    expect(await first.answer).toBe(true);
    cleanup();
    const second = await ask({ title: 'Go?' });
    button('Abbrechen').click();
    expect(await second.answer).toBe(false);
    cleanup();
    const third = await ask({ title: 'Go?' });
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    expect(await third.answer).toBe(false);
  });

  it('puts the focus on the button that destroys nothing', async () => {
    await ask({ color: 'error', title: 'Delete?' });
    await until(() => text(document.activeElement) === 'Abbrechen');
    cleanup();
    await ask({ title: 'Go?' });
    await until(() => text(document.activeElement) === 'Bestätigen');
  });

  it('waits for the text to be typed', async () => {
    const { answer, dialog: element } = await ask({ requireText: 'Project $& A', title: 'Delete?' });
    const input = element.querySelector('input')!;
    expect(text(element.querySelector('label'))).toContain('„Project $& A“');
    expect(element.querySelector('label')!.htmlFor).toBe(input.id);
    expect(button('Bestätigen').disabled).toBe(true);
    input.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await type(input, 'Project $& A');
    expect(button('Bestätigen').disabled).toBe(false);
    button('Bestätigen').click();
    expect(await answer).toBe(true);
  });

  it('takes leaving the page for a no', async () => {
    const { answer, router } = await ask({ title: 'Delete?' });
    await router.push('/other');
    expect(await answer).toBe(false);
  });

  it('takes its texts from app.config', async () => {
    await ask({ title: 'Go?' }, { ltConfirm: { labels: { cancel: 'No', confirm: 'Yes' } } });
    expect(all('[role=alertdialog] button').map(text)).toEqual(['No', 'Yes']);
  });
});

describe('useLtUnsavedChanges', () => {
  const form = reactive<{ name: null | string }>({ name: null });
  let guard: UseLtUnsavedChangesReturn;

  async function open(options: (guard: () => UseLtUnsavedChangesReturn) => Partial<LtUnsavedChangesOptions> = () => ({})) {
    form.name = null;
    const page = defineComponent({
      setup() {
        guard = useLtUnsavedChanges({ state: form, ...options(() => guard) });
        return () => h('h1', 'Form');
      },
    });
    return mount({ '/form/:id': page, '/guarded': other, '/other': other }, { path: '/form/1' });
  }
  const unloadIsHeld = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it('asks nobody without changes, and emptying a field again is none', async () => {
    const router = await open();
    form.name = 'a';
    expect([guard.isDirty.value, unloadIsHeld()]).toEqual([true, true]);
    form.name = '';
    expect([guard.isDirty.value, unloadIsHeld()]).toEqual([false, false]);
    await router.push('/other');
    expect(router.currentRoute.value.path).toBe('/other');
  });

  it('stays, or goes without the changes, as the user says', async () => {
    const router = await open();
    form.name = 'a';
    let leaving = router.push('/other');
    await until(dialog);
    expect(all('[role=alertdialog] button').map(text)).toEqual(['Auf der Seite bleiben', 'Verwerfen']);
    button('Auf der Seite bleiben').click();
    await leaving;
    expect(router.currentRoute.value.path).toBe('/form/1');
    await until(() => !dialog());
    leaving = router.push('/other');
    await until(dialog);
    button('Verwerfen').click();
    await leaving;
    expect(router.currentRoute.value.path).toBe('/other');
    expect(unloadIsHeld()).toBe(false);
  });

  it.each([
    ['throws', () => Promise.reject(new Error('down'))],
    ['answers false', () => false],
    ['reports its error itself and returns', () => undefined],
  ])('keeps the page when save %s', async (_name, save) => {
    const router = await open(() => ({ save }));
    form.name = 'a';
    const leaving = router.push('/other');
    await until(dialog);
    button('Speichern').click();
    await leaving;
    expect(router.currentRoute.value.path).toBe('/form/1');
    expect(guard.isDirty.value).toBe(true);
  });

  it('goes on after saving', async () => {
    const router = await open((current) => ({ save: () => current().markSaved() }));
    form.name = 'a';
    const leaving = router.push('/other');
    await until(dialog);
    button('Speichern').click();
    await leaving;
    expect(router.currentRoute.value.path).toBe('/other');
  });

  it('asks before another record, not for a new query', async () => {
    const router = await open();
    form.name = 'a';
    await router.push('/form/1?tab=2');
    expect(router.currentRoute.value.query.tab).toBe('2');
    const leaving = router.push('/form/2');
    await until(dialog);
    button('Verwerfen').click();
    await leaving;
    expect(router.currentRoute.value.path).toBe('/form/2');
  });

  it('asks once when the target redirects, and again after a stopped navigation', async () => {
    const ask = vi.fn(async () => 'discard' as const);
    const router = await open(() => ({ ask }));
    form.name = 'a';
    let block = true;
    router.beforeEach((to) => (to.path === '/guarded' ? (block ? false : '/other') : undefined));
    await router.push('/guarded');
    expect(router.currentRoute.value.path).toBe('/form/1');
    block = false;
    await router.push('/guarded');
    expect(router.currentRoute.value.path).toBe('/other');
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask).toHaveBeenCalledWith({ canSave: false });
  });

  it.each([
    ['a clean form', false, 1],
    ['an answered question', true, 2],
  ])('asks again when the navigation after %s ended in an error', async (_name, dirtyBefore, questions) => {
    const ask = vi.fn(async () => 'discard' as const);
    const router = await open(() => ({ ask }));
    if (dirtyBefore) form.name = 'a';
    const stop = router.beforeEach(() => {
      throw new Error('api down');
    });
    await router.push('/other').catch(() => {});
    stop();
    expect(router.currentRoute.value.path).toBe('/form/1');
    form.name = 'typed afterwards';
    await router.push('/other');
    expect(ask).toHaveBeenCalledTimes(questions);
  });

  it('asks about input typed while a slow navigation was pending', async () => {
    const ask = vi.fn(async () => 'stay' as const);
    const router = await open(() => ({ ask }));
    router.beforeEach((to) => (to.path === '/guarded' ? new Promise(() => {}) : undefined));
    void router.push('/guarded');
    await settle();
    form.name = 'a';
    await router.push('/other');
    expect(ask).toHaveBeenCalledOnce();
    expect(router.currentRoute.value.path).toBe('/form/1');
  });

  it('counts input typed during the request as unsaved', async () => {
    await open();
    form.name = 'a';
    const sent = { ...form };
    form.name = 'ab';
    guard.markSaved(sent);
    expect([guard.isDirty.value, unloadIsHeld()]).toEqual([true, true]);
    form.name = 'a';
    expect(guard.isDirty.value).toBe(false);
  });

  it('keeps the page when the question itself fails', async () => {
    const router = await open(() => ({ ask: () => Promise.reject(new Error('chunk')) }));
    form.name = 'a';
    await router.push('/other');
    expect(router.currentRoute.value.path).toBe('/form/1');
  });

  it('speaks of continuing where the page stays open', async () => {
    await open();
    form.name = 'a';
    const answer = guard.confirmLeave();
    const element = await until(dialog);
    expect(text(element)).toContain('Wenn du jetzt fortfährst, gehen deine Änderungen verloren.');
    expect(all('button', element).map(text)).toEqual(['Weiter bearbeiten', 'Verwerfen']);
    button('Weiter bearbeiten').click();
    expect(await answer).toBe(false);
  });

  it('asks again about input typed after the answer, while the navigation still runs', async () => {
    const ask = vi.fn(async () => 'discard' as const);
    const router = await open(() => ({ ask }));
    let arrive!: () => void;
    const slow = new Promise<void>((resolve) => (arrive = resolve));
    router.beforeEach(async (to) => {
      if (to.path !== '/guarded') return undefined;
      await slow;
      return '/other';
    });
    form.name = 'a';
    const leaving = router.push('/guarded');
    await until(() => ask.mock.calls.length === 1);
    await settle();
    form.name = 'ab';
    ask.mockResolvedValue('stay' as never);
    arrive();
    await leaving;
    expect(ask).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.path).toBe('/form/1');
  });
});

describe('useLtConfirmLeave', () => {
  const first = reactive({ name: '' });
  const second = reactive({ name: '' });
  const askFirst = vi.fn<NonNullable<LtUnsavedChangesOptions['ask']>>();
  const askSecond = vi.fn<NonNullable<LtUnsavedChangesOptions['ask']>>();
  let confirmLeave: ReturnType<typeof useLtConfirmLeave>;

  const formOf = (state: { name: string }, ask?: LtUnsavedChangesOptions['ask']) =>
    defineComponent({
      setup() {
        useLtUnsavedChanges({ ask, state });
        return () => h('p', 'Form');
      },
    });
  const pageWith = (...forms: ReturnType<typeof formOf>[]) =>
    defineComponent({
      setup() {
        confirmLeave = useLtConfirmLeave();
        return () =>
          h(
            'main',
            forms.map((form) => h(form)),
          );
      },
    });

  beforeEach(() => {
    first.name = '';
    second.name = '';
    askFirst.mockReset().mockResolvedValue('discard');
    askSecond.mockReset().mockResolvedValue('discard');
  });

  it('asks about leaving the page, and the navigation after it does not ask again', async () => {
    const router = await mount({ '/': pageWith(formOf(first)), '/login': other });
    expect(await confirmLeave()).toBe(true);
    first.name = 'a';
    const answer = confirmLeave();
    expect(text(await until(dialog))).toContain('Wenn du die Seite jetzt verlässt');
    button('Verwerfen').click();
    expect(await answer).toBe(true);
    await until(() => !dialog());
    await router.push('/login');
    expect(router.currentRoute.value.path).toBe('/login');
  });

  it('asks again when something was typed after the answer', async () => {
    const router = await mount({ '/': pageWith(formOf(first, askFirst)), '/login': other });
    first.name = 'a';
    expect(await confirmLeave()).toBe(true);
    first.name = 'ab';
    askFirst.mockResolvedValue('stay');
    await router.push('/login');
    expect(askFirst).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('asks about input typed after saving, for a form that only says whether it is dirty', async () => {
    const dirty = ref(false);
    const form = defineComponent({
      setup() {
        useLtUnsavedChanges({ ask: askFirst, dirty, save: () => void (dirty.value = false) });
        return () => h('p', 'Form');
      },
    });
    const router = await mount({ '/': pageWith(form), '/login': other });
    dirty.value = true;
    askFirst.mockResolvedValue('save');
    expect(await confirmLeave()).toBe(true);
    dirty.value = true;
    askFirst.mockResolvedValue('stay');
    await router.push('/login');
    expect(askFirst).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('asks again when signing out failed and more was typed, for a form that only says whether it is dirty', async () => {
    const form = defineComponent({
      setup() {
        useLtUnsavedChanges({ ask: askFirst, dirty: true });
        return () => h('input');
      },
    });
    const router = await mount({ '/': pageWith(form), '/login': other });
    expect(await confirmLeave()).toBe(true);
    (await until(() => all('input')[0])).dispatchEvent(new Event('input', { bubbles: true }));
    askFirst.mockResolvedValue('stay');
    await router.push('/login');
    expect(askFirst).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('lets the page reload after the answer, and holds it again after more input', async () => {
    const unload = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    await mount({ '/': pageWith(formOf(first, askFirst)) });
    first.name = 'a';
    expect(unload()).toBe(true);
    expect(await confirmLeave()).toBe(true);
    expect(unload()).toBe(false);
    first.name = 'ab';
    expect(unload()).toBe(true);
  });

  it('forgets the answers for the other forms when the user stays for one', async () => {
    const router = await mount({ '/': pageWith(formOf(first, askFirst), formOf(second, askSecond)), '/login': other });
    first.name = 'a';
    second.name = 'b';
    askSecond.mockResolvedValue('stay');
    expect(await confirmLeave()).toBe(false);
    askFirst.mockResolvedValue('stay');
    await router.push('/login');
    expect(askFirst).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('asks nobody about a page that is left or only kept alive', async () => {
    const layout = defineComponent({
      setup() {
        confirmLeave = useLtConfirmLeave();
        return () => h(RouterView, null, { default: ({ Component }: { Component: never }) => h(KeepAlive, null, { default: () => Component }) });
      },
    });
    const router = await mount({ '/': layout }, {});
    router.addRoute({
      children: [
        { component: formOf(first, askFirst), path: 'form' },
        { component: other, path: 'other' },
      ],
      component: layout,
      path: '/kept',
    });
    await router.push('/kept/form');
    first.name = 'a';
    await router.push('/kept/other');
    await settle();
    expect(askFirst).toHaveBeenCalledOnce();
    expect(await confirmLeave()).toBe(true);
    expect(askFirst).toHaveBeenCalledOnce();
    await router.push('/kept/form');
    await settle();
    await confirmLeave();
    expect(askFirst).toHaveBeenCalledTimes(2);
  });
});
