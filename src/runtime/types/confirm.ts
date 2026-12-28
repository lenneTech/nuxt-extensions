/**
 * Types of `useLtConfirm()` and `useLtUnsavedChanges()`
 */

import type { ComputedRef, MaybeRefOrGetter } from 'vue';

/** Colors of Nuxt UI's buttons */
export type LtConfirmColor = 'error' | 'info' | 'neutral' | 'primary' | 'secondary' | 'success' | 'warning';

export interface LtConfirmOptions {
  /** Default: "Abbrechen" / "Cancel" */
  cancelLabel?: string;
  /** Color of the confirming button. `error` puts the focus on the cancelling one, so that Enter deletes nothing. Default `primary` */
  color?: LtConfirmColor;
  /** Default: "Bestätigen" / "Confirm" */
  confirmLabel?: string;
  description?: string;
  /** Text the user has to type before the confirming button works */
  requireText?: string;
  title: string;
}

/** What `ask` of `useLtUnsavedChanges()` answers */
export type LtUnsavedChoice = 'discard' | 'save' | 'stay';

export interface LtUnsavedChangesOptions {
  /** Replaces the dialog, for a project with its own */
  ask?: (context: { canSave: boolean }) => Promise<LtUnsavedChoice>;
  /** Whether there is something to lose, where the project knows that itself. Wins over `state` */
  dirty?: MaybeRefOrGetter<boolean>;
  /**
   * Saves, and adds "save" to the dialog. The page stays open when it throws, answers `false`, or
   * leaves changes behind: with `state` they end with `markSaved()`, with `dirty` when that turns `false`.
   */
  save?: () => Promise<boolean | void> | boolean | void;
  /** The form. Changed means different from the last `markSaved()`, at first from the start; empty text, `null` and a missing value count as the same */
  state?: MaybeRefOrGetter<unknown>;
}

export interface UseLtUnsavedChangesReturn {
  /** Ask before the input is replaced or closed while the page stays: another record in the form, a dialog, a tab. `true`: go on */
  confirmLeave: () => Promise<boolean>;
  isDirty: ComputedRef<boolean>;
  /**
   * Nothing is unsaved any more: after loading the record and after saving it. After a request pass what
   * was sent; without it, input typed while the request ran would count as saved
   */
  markSaved: (sent?: unknown) => void;
}

/** Texts of `useLtConfirm()` and `useLtUnsavedChanges()` */
export interface LtConfirmLabels {
  cancel: string;
  confirm: string;
  /** `[text]` */
  requireText: string;
  /** The page is left: a link, the back button, signing out */
  unsavedDescription: string;
  unsavedDiscard: string;
  /** Instead of `unsavedStay` where the page stays open (`confirmLeave()`) */
  unsavedKeepEditing: string;
  /** Instead of `unsavedDescription` where the page stays open (`confirmLeave()`) */
  unsavedReplaceDescription: string;
  unsavedSave: string;
  unsavedSaveFailed: string;
  unsavedStay: string;
  unsavedTitle: string;
}

/** Project-wide defaults, `app.config.ts` key `ltConfirm` */
export interface LtConfirmAppConfig {
  labels?: Partial<LtConfirmLabels>;
}
