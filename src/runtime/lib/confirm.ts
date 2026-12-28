/**
 * The dialog behind `useLtConfirm()` and `useLtUnsavedChanges()`
 */

import type { LtConfirmAppConfig, LtConfirmLabels, LtConfirmOptions } from '../types/confirm';

import { useAppConfig, useNuxtApp, useRouter } from '#imports';
import { ltI18nText } from './i18n-text';

/** Texts in the language of the app; `ltConfirm.labels` in `app.config.ts` wins */
export function getLtConfirmLabels(): LtConfirmLabels {
  const nuxtApp = useNuxtApp();
  const t = (key: string, fallback: string): string => ltI18nText(nuxtApp, key, fallback);
  return {
    cancel: t('lt.confirm.cancel', 'Abbrechen'),
    confirm: t('lt.confirm.confirm', 'Bestätigen'),
    requireText: t('lt.confirm.requireText', 'Gib zur Bestätigung „[text]“ ein'),
    unsavedDescription: t('lt.confirm.unsavedDescription', 'Wenn du die Seite jetzt verlässt, gehen deine Änderungen verloren.'),
    unsavedDiscard: t('lt.confirm.unsavedDiscard', 'Verwerfen'),
    unsavedKeepEditing: t('lt.confirm.unsavedKeepEditing', 'Weiter bearbeiten'),
    unsavedReplaceDescription: t('lt.confirm.unsavedReplaceDescription', 'Wenn du jetzt fortfährst, gehen deine Änderungen verloren.'),
    unsavedSave: t('lt.confirm.unsavedSave', 'Speichern'),
    unsavedSaveFailed: t('lt.confirm.unsavedSaveFailed', 'Das Speichern ist fehlgeschlagen. Deine Änderungen sind noch da.'),
    unsavedStay: t('lt.confirm.unsavedStay', 'Auf der Seite bleiben'),
    unsavedTitle: t('lt.confirm.unsavedTitle', 'Ungespeicherte Änderungen'),
    ...(useAppConfig() as { ltConfirm?: LtConfirmAppConfig }).ltConfirm?.labels,
  };
}

/**
 * Opens the dialog. Call the factory in `setup`, the result whenever needed.
 *
 * Nuxt UI is an optional peer and the dialog is rarely open, so both are loaded with the first question.
 * A failed load rejects; the caller must take that for "no".
 */
export function createLtConfirmDialog(): (options: LtConfirmOptions & { alternativeLabel?: string }) => Promise<'alternative' | 'cancel' | 'confirm'> {
  const nuxtApp = useNuxtApp();
  const router = useRouter();

  return async (options) => {
    const [{ useOverlay }, { default: LtConfirmDialog }] = await Promise.all([import('@nuxt/ui/composables/useOverlay'), import('../components/confirm/LtConfirmDialog.vue')]);
    const labels = nuxtApp.runWithContext(() => getLtConfirmLabels()) as LtConfirmLabels;
    // One overlay per question. Without `destroyOnClose` each would stay in the app's list for good
    const overlay = useOverlay().create(LtConfirmDialog, { destroyOnClose: true });
    // A question about a page the user has left must not be answered on the next one
    const stopWatching = router.afterEach((to, from, failure) => {
      if (!failure && to.path !== from.path) {
        overlay.close('cancel');
      }
    });
    try {
      // Escape and a click beside the dialog answer nothing
      return (await overlay.open({ ...options, labels })) ?? 'cancel';
    } finally {
      stopWatching();
    }
  };
}
