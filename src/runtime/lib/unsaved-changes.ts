/** A form of `useLtUnsavedChanges()` on an open page */
export interface LtUnsavedForm {
  /** Forget the last answer: the page stays open after all */
  askAgain: () => void;
  /** Whether the page may be left; asks when input would be lost */
  mayLeave: () => Promise<boolean>;
}

/** By app, never one list for all: the module scope of a server is shared by every request */
const forms = new WeakMap<object, Set<LtUnsavedForm>>();

/** The forms on the open pages of this app. Connects `useLtUnsavedChanges()` with `useLtConfirmLeave()` */
export function ltUnsavedForms(nuxtApp: object): Set<LtUnsavedForm> {
  const open = forms.get(nuxtApp) ?? new Set();
  forms.set(nuxtApp, open);
  return open;
}

/**
 * Text that is equal exactly when two form states are. Nothing entered is written in three ways
 * (`''`, `null`, missing), and a field that was filled and emptied again has no change to lose.
 */
export function serializeLtFormState(state: unknown): string {
  return JSON.stringify(normalize(state, new Set())) ?? '';
}

function normalize(value: unknown, parents: Set<object>): unknown {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  if (typeof value === 'bigint') {
    return `${value}n`;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return `date:${value.getTime()}`;
  }
  // JSON knows neither files nor collections and would write all of them as `{}`
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    const file = value as Partial<File> & Blob;
    return `file:${file.name}:${file.size}:${file.lastModified}:${file.type}`;
  }
  if (parents.has(value)) {
    return 'circular';
  }
  parents.add(value);
  let result: unknown;
  if (Array.isArray(value)) {
    // A placeholder keeps the position: `['a', '']` and `['a']` differ
    result = value.map((entry) => normalize(entry, parents) ?? null);
  } else if (value instanceof Map || value instanceof Set) {
    result = [...value].map((entry) => normalize(entry, parents) ?? null);
  } else {
    const entries = Object.entries(value)
      .map(([key, entry]) => [key, normalize(entry, parents)] as const)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    result = Object.fromEntries(entries);
  }
  parents.delete(value);
  return result;
}
