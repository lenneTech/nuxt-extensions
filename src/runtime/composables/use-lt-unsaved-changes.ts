/**
 * Unsaved Changes Composable
 *
 * Asks before a page with unsaved input is left: by a link, the back button, a reload or closing the tab.
 */

import type { LtUnsavedChangesOptions, LtUnsavedChoice, UseLtUnsavedChangesReturn } from '../types/confirm';

import { computed, getCurrentScope, onActivated, onDeactivated, onScopeDispose, ref, toValue } from 'vue';

import { onBeforeRouteLeave, onBeforeRouteUpdate, useNuxtApp, useRouter } from '#imports';
import { createLtConfirmDialog, getLtConfirmLabels } from '../lib/confirm';
import { ltAddToast } from '../lib/toast';
import { ltUnsavedForms, serializeLtFormState } from '../lib/unsaved-changes';

/**
 * Call it in `setup` of the page or of a component on it.
 *
 * @example
 * ```typescript
 * const form = reactive({ name: '' });
 * const { markSaved } = useLtUnsavedChanges({ save, state: form });
 *
 * async function save() {
 *   const sent = { ...form }; // what is typed while the request runs is not saved yet
 *   await updateUser(sent); // throws when it fails: the page stays open
 *   markSaved(sent);
 * }
 * ```
 */
export function useLtUnsavedChanges(options: LtUnsavedChangesOptions): UseLtUnsavedChangesReturn {
  const nuxtApp = useNuxtApp();
  const router = useRouter();
  const openDialog = options.ask ? undefined : createLtConfirmDialog();

  const current = (): string => serializeLtFormState(toValue(options.state));
  const saved = ref(current());
  // Read afresh on every decision: a state that is not reactive would leave the computed below behind
  const hasChanges = (): boolean => (options.dirty === undefined ? current() !== saved.value : toValue(options.dirty));
  const isDirty = computed(hasChanges);

  function markSaved(sent?: unknown): void {
    saved.value = sent === undefined ? current() : serializeLtFormState(sent);
  }

  async function askUser(leavingPage: boolean): Promise<LtUnsavedChoice> {
    if (options.ask) {
      return options.ask({ canSave: !!options.save });
    }
    const labels = nuxtApp.runWithContext(() => getLtConfirmLabels()) as ReturnType<typeof getLtConfirmLabels>;
    const texts = {
      cancelLabel: leavingPage ? labels.unsavedStay : labels.unsavedKeepEditing,
      description: leavingPage ? labels.unsavedDescription : labels.unsavedReplaceDescription,
      title: labels.unsavedTitle,
    };
    const outcome = await openDialog!(
      options.save ? { ...texts, alternativeLabel: labels.unsavedDiscard, confirmLabel: labels.unsavedSave } : { ...texts, color: 'error', confirmLabel: labels.unsavedDiscard },
    );
    if (outcome === 'cancel') {
      return 'stay';
    }
    return options.save && outcome === 'confirm' ? 'save' : 'discard';
  }

  /** `false` unless the input is safe or given up: whatever goes wrong here, it must not be lost */
  async function decide(leavingPage: boolean): Promise<boolean> {
    let choice: LtUnsavedChoice;
    try {
      choice = await askUser(leavingPage);
    } catch (error) {
      console.error('[useLtUnsavedChanges] The question could not be shown, the page stays open.', error);
      return false;
    }
    if (choice !== 'save') {
      return choice === 'discard';
    }
    try {
      if ((await options.save?.()) === false) {
        return false;
      }
    } catch (error) {
      const description = nuxtApp.runWithContext(() => getLtConfirmLabels().unsavedSaveFailed) as string;
      console.error('[useLtUnsavedChanges] Saving failed, the page stays open.', error);
      void nuxtApp.runWithContext(() => ltAddToast({ color: 'error', title: description }));
      return false;
    }
    // A `save` that reports its error itself returns as if all was well. The changes tell the truth
    if (hasChanges()) {
      if (import.meta.dev) {
        console.warn(
          '[useLtUnsavedChanges] `save` returned, but there are still changes, so the page stays open. Call `markSaved()` after saving, or answer `false` when it failed.',
        );
      }
      return false;
    }
    return true;
  }

  // A second attempt while the dialog is open (the back button) waits for the same answer
  let deciding: Promise<boolean> | undefined;
  function confirm(leavingPage: boolean): Promise<boolean> {
    if (!hasChanges()) {
      return Promise.resolve(true);
    }
    deciding ??= decide(leavingPage).finally(() => (deciding = undefined));
    return deciding;
  }

  // The answer counts for one navigation, whose redirects run the guards again and must not ask twice, and only for the
  // input it was given for. With `dirty` alone there is no input to compare: there it ends with the next entry on the page
  let released: string | undefined;
  async function mayLeave(): Promise<boolean> {
    // Without changes nothing was answered: input typed while a slow navigation is pending still asks
    if (!hasChanges() || released === current()) {
      return true;
    }
    const leave = await confirm(true);
    // After saving there is nothing to remember, and `dirty` alone could not tell later input from it
    released = leave && hasChanges() ? current() : undefined;
    return leave;
  }
  const askAgain = (): void => {
    released = undefined;
  };
  const stopAfterEach = router.afterEach(askAgain);
  // A navigation that ends in an error (a middleware whose request failed) never reaches `afterEach`, and the page stays
  const stopOnError = router.onError(askAgain);
  onBeforeRouteLeave(mayLeave);
  // Another record on the same page. A new query or hash keeps the page and its input
  onBeforeRouteUpdate((to, from) => to.path === from.path || mayLeave());

  // Browsers show their own text here and allow no other
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    // Signing out may load the login page anew: what was answered before is not asked a second time
    if (hasChanges() && released !== current()) {
      event.preventDefault();
    }
  };
  // As the router does with its guards: a page that is only kept alive is not asked about
  const form = { askAgain, mayLeave };
  const entryEvents = options.state === undefined ? ['input', 'change'] : [];
  const close = (): void => {
    ltUnsavedForms(nuxtApp).delete(form);
  };
  if (import.meta.client) {
    window.addEventListener('beforeunload', onBeforeUnload);
    entryEvents.forEach((name) => window.addEventListener(name, askAgain, true));
    ltUnsavedForms(nuxtApp).add(form);
    onActivated(() => ltUnsavedForms(nuxtApp).add(form));
    onDeactivated(close);
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      stopAfterEach();
      stopOnError();
      close();
      if (import.meta.client) {
        window.removeEventListener('beforeunload', onBeforeUnload);
        entryEvents.forEach((name) => window.removeEventListener(name, askAgain, true));
      }
    });
  }

  return { confirmLeave: () => confirm(false), isDirty, markSaved };
}
