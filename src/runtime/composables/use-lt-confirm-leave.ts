/**
 * Confirm Leave Composable
 *
 * Asks about unsaved input on the open pages before a step that ends in leaving them, such as signing out.
 */

import { useNuxtApp } from '#imports';
import { ltUnsavedForms } from '../lib/unsaved-changes';

/**
 * Call it in `setup`, and the returned function before the step. It asks for every form with
 * `useLtUnsavedChanges()`, while the session still exists and "save" works; on the way to the login page
 * it would be too late. `true`: go on. The answers also count for the next navigation, each for the
 * input it was given for.
 *
 * @example
 * ```typescript
 * const confirmLeave = useLtConfirmLeave();
 *
 * async function handleSignOut() {
 *   if (!(await confirmLeave())) return;
 *   await signOut();
 *   await navigateTo('/auth/login');
 * }
 * ```
 */
export function useLtConfirmLeave(): () => Promise<boolean> {
  const nuxtApp = useNuxtApp();
  return async () => {
    const open = [...ltUnsavedForms(nuxtApp)];
    for (const form of open) {
      if (!(await form.mayLeave())) {
        // No navigation ends here that would take back what was answered for the forms before
        open.forEach((other) => other.askAgain());
        return false;
      }
    }
    return true;
  };
}
