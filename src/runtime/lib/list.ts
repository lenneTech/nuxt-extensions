/**
 * Pure parts of `useLtList()`: search, sort and the REST parameters
 */

import type { LtListParams, LtListQuery, LtListSort, LtListValueResolver } from '../types/list';

/** `null`, `undefined`, blank text and an invalid date have nothing to show or to sort by */
export function isLtEmptyValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (typeof value === 'number' && Number.isNaN(value)) ||
    (value instanceof Date && Number.isNaN(value.getTime()))
  );
}

/** Value at a property path (`profile.name`) */
export function ltValueAtPath(row: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => (current as null | Record<string, unknown> | undefined)?.[key], row);
}

/** Rows that contain `term` in one of the columns or in the extra text, ignoring case */
export function searchLtRows<T>(
  rows: readonly T[],
  term: string,
  options: { getValue: LtListValueResolver<T>; keys?: readonly string[]; text?: (row: T) => null | string | undefined },
): readonly T[] {
  const needle = term.trim().toLowerCase();
  if (!needle) {
    return rows;
  }
  const matches = (value: unknown): boolean => (typeof value === 'string' || typeof value === 'number') && String(value).toLowerCase().includes(needle);
  return rows.filter((row) => {
    const values = options.keys ? options.keys.map((key) => options.getValue(row, key)) : Object.values(row as Record<string, unknown>);
    return values.some(matches) || matches(options.text?.(row));
  });
}

/** A sorted copy. Empty values stay at their end in both directions, equal rows keep their order */
export function sortLtRows<T>(
  rows: readonly T[],
  sort: LtListSort | undefined,
  options: { emptyValues?: 'first' | 'last'; getValue: LtListValueResolver<T>; locale?: string },
): readonly T[] {
  if (!sort) {
    return rows;
  }
  const collator = new Intl.Collator(options.locale ?? 'de', { numeric: true, sensitivity: 'base' });
  const factor = sort.direction === 'desc' ? -1 : 1;
  const emptyOrder = options.emptyValues === 'first' ? -1 : 1;
  return rows
    .map((row) => ({ row, value: options.getValue(row, sort.column) }))
    .sort((a, b) => {
      const emptyA = isLtEmptyValue(a.value);
      const emptyB = isLtEmptyValue(b.value);
      if (emptyA || emptyB) {
        return emptyA === emptyB ? 0 : emptyA ? emptyOrder : -emptyOrder;
      }
      return compareValues(a.value, b.value, collator) * factor;
    })
    .map((entry) => entry.row);
}

/**
 * REST parameters for a list request: `limit`, `offset`, `search`, `sort=field:asc`.
 *
 * @param sortFields - API field per column id, where the two differ
 *
 * @example
 * ```typescript
 * const list = useLtList({ fetch: (query, { signal }) => loadUsers({ query: toLtListParams(query, { name: 'lastName' }), signal }) });
 * ```
 */
export function toLtListParams(query: LtListQuery, sortFields: Record<string, string> = {}): LtListParams {
  const params: LtListParams = {};
  if (query.pageSize > 0) {
    params.limit = query.pageSize;
    params.offset = (query.page - 1) * query.pageSize;
  }
  if (query.search) {
    params.search = query.search;
  }
  if (query.sort) {
    params.sort = `${sortFields[query.sort.column] ?? query.sort.column}:${query.sort.direction}`;
  }
  return params;
}

function compareValues(a: unknown, b: unknown, collator: Intl.Collator): number {
  const left = a instanceof Date ? a.getTime() : a;
  const right = b instanceof Date ? b.getTime() : b;
  if ((typeof left === 'number' && typeof right === 'number') || (typeof left === 'boolean' && typeof right === 'boolean')) {
    return Number(left) - Number(right);
  }
  return collator.compare(String(left), String(right));
}
