/**
 * Confirm Composable
 *
 * Asks before an action and answers with `true` or `false`. Needs Nuxt UI and its `<UApp>`.
 */

import type { LtConfirmOptions } from '../types/confirm';

import { createLtConfirmDialog } from '../lib/confirm';

/**
 * Call it in `setup`, and the returned function on a click.
 *
 * @example
 * ```typescript
 * const confirm = useLtConfirm();
 *
 * async function remove(user: User) {
 *   if (await confirm({ color: 'error', confirmLabel: 'Löschen', title: `${user.name} löschen?` })) {
 *     await deleteUser(user.id);
 *   }
 * }
 * ```
 */
export function useLtConfirm(): (options: LtConfirmOptions) => Promise<boolean> {
  const ask = createLtConfirmDialog();
  return async (options) => (await ask(options)) === 'confirm';
}
