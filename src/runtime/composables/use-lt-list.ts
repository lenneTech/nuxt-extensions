/**
 * List Composable
 *
 * Search, sort, paging, selection and states of a list, without any markup. `<LtDataTable>` renders
 * it as a table; cards or an own layout can use it directly.
 *
 * - Client mode: `data` holds all rows, the list searches, sorts and pages them.
 * - Server mode with `fetch`: the list loads each page itself, in the browser after mount.
 * - Server mode without `fetch`: the page watches `query`, loads, and hands over `data` and `total`.
 */

import type { LtList, LtListAppConfig, LtListOptions, LtListQuery, LtListSort, LtListSortDirection, LtListState, LtListValueResolver } from '../types/list';

import { computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, ref, shallowRef, toValue, watch } from 'vue';

import { useAppConfig, useNuxtApp } from '#imports';
import { ltValueAtPath, searchLtRows, sortLtRows } from '../lib/list';

const DEFAULT_PAGE_SIZE = 25;
const DEFAULT_SEARCH_DEBOUNCE = 300;

/**
 * @example
 * ```typescript
 * // All rows are here
 * const list = useLtList({ data: users, searchKeys: ['name', 'email'] });
 *
 * // The API searches, sorts and pages
 * const list = useLtList<User>({
 *   fetch: (query, { signal }) => loadUsers({ query: toLtListParams(query), signal }),
 *   sort: { column: 'name', direction: 'asc' },
 * });
 * ```
 */
export function useLtList<T extends object>(options: LtListOptions<T>): LtList<T> {
  const appConfig = (useAppConfig() as { ltList?: LtListAppConfig }).ltList ?? {};
  const i18n = (useNuxtApp() as { $i18n?: { locale?: { value?: string } } }).$i18n;

  const mode = options.mode ?? (options.fetch || options.total !== undefined ? 'server' : 'client');
  const initialPageSize = options.pageSize ?? appConfig.pageSize ?? DEFAULT_PAGE_SIZE;

  const search = ref('');
  const searchTerm = ref('');
  const sort = ref<LtListSort | undefined>(options.sort);
  const page = ref(1);
  const pageSize = ref(initialPageSize === false ? 0 : initialPageSize);

  // ---------------------------------------------------------------------------
  // Query
  // ---------------------------------------------------------------------------
  const query = computed<LtListQuery>(() => ({
    page: page.value,
    pageSize: pageSize.value,
    search: searchTerm.value,
    ...(sort.value ? { sort: { ...sort.value } } : {}),
  }));
  // The object above is new on every evaluation; this only changes when its content does
  const queryKey = computed(() => JSON.stringify(query.value));

  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  watch(search, (value) => {
    clearTimeout(searchTimer);
    const term = value.trim();
    // Emptying the field is a decision, not typing
    if (!term) {
      searchTerm.value = '';
      return;
    }
    searchTimer = setTimeout(() => (searchTerm.value = term), options.searchDebounce ?? appConfig.searchDebounce ?? DEFAULT_SEARCH_DEBOUNCE);
  });
  // Page 4 of another search, order or size means nothing. `sync`, so that the query changes once and not twice
  watch([searchTerm, sort, pageSize], () => (page.value = 1), { deep: true, flush: 'sync' });

  function toggleSort(column: string, first: LtListSortDirection = 'asc'): void {
    const other = first === 'asc' ? 'desc' : 'asc';
    sort.value = { column, direction: sort.value?.column === column && sort.value.direction === first ? other : first };
  }

  // ---------------------------------------------------------------------------
  // Loading with `fetch`
  // ---------------------------------------------------------------------------
  const fetched = shallowRef<readonly T[]>([]);
  const fetchedTotal = ref(0);
  const fetchError = shallowRef<unknown>();
  // From the start, so that neither the server nor the first render claims there is no data
  const fetching = ref(!!options.fetch);
  let running: AbortController | undefined;

  async function refresh(): Promise<void> {
    if (!options.fetch) {
      await options.refresh?.();
      return;
    }
    running?.abort();
    const controller = new AbortController();
    running = controller;
    fetching.value = true;
    try {
      const result = await options.fetch(query.value, { signal: controller.signal });
      if (running !== controller) {
        return;
      }
      fetched.value = result.items;
      fetchedTotal.value = result.totalCount;
      fetchError.value = undefined;
    } catch (error) {
      if (running === controller) {
        fetchError.value = error ?? new Error('List could not be loaded');
      }
    } finally {
      if (running === controller) {
        fetching.value = false;
      }
    }
  }

  if (options.fetch) {
    watch(queryKey, () => void refresh());
    if (getCurrentInstance()) {
      onMounted(() => void refresh());
    } else if (import.meta.client) {
      void refresh();
    }
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimeout(searchTimer);
      running?.abort();
      running = undefined;
    });
  }

  // ---------------------------------------------------------------------------
  // Rows
  // ---------------------------------------------------------------------------
  const columnResolver = shallowRef<LtListValueResolver<T>>(ltValueAtPath);
  const getValue: LtListValueResolver<T> = (row, column) => (options.getValue ?? columnResolver.value)(row, column);

  const source = computed<readonly T[]>(() => (options.fetch ? fetched.value : (toValue(options.data) ?? [])));
  const matching = computed<readonly T[]>(() =>
    mode === 'server' ? source.value : searchLtRows(source.value, searchTerm.value, { getValue, keys: options.searchKeys, text: options.searchText }),
  );
  const sorted = computed<readonly T[]>(() =>
    mode === 'server'
      ? matching.value
      : sortLtRows(matching.value, sort.value, { emptyValues: options.emptyValues ?? appConfig.emptyValues, getValue, locale: options.locale ?? i18n?.locale?.value }),
  );
  const rows = computed<readonly T[]>(() =>
    mode === 'server' || pageSize.value === 0 ? sorted.value : sorted.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
  );

  const total = computed(() => {
    if (mode === 'client') {
      return matching.value.length;
    }
    return options.fetch ? fetchedTotal.value : (toValue(options.total) ?? source.value.length);
  });
  const pageCount = computed(() => (pageSize.value === 0 ? 1 : Math.max(1, Math.ceil(total.value / pageSize.value))));

  const loading = computed(() => fetching.value || !!toValue(options.loading));
  const error = computed(() => fetchError.value ?? toValue(options.error) ?? undefined);
  const state = computed<LtListState>(() => {
    if (rows.value.length > 0) return 'ready';
    if (loading.value) return 'loading';
    if (error.value) return 'error';
    return searchTerm.value ? 'noResults' : 'empty';
  });

  // The last row of the last page was deleted: show the page that is the last one now
  watch([pageCount, loading], () => {
    if (!loading.value && page.value > pageCount.value) {
      page.value = pageCount.value;
    }
  });

  // ---------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------
  // With the rows themselves: on another page only the key would be left
  const selection = shallowRef<ReadonlyMap<string, T>>(new Map());

  function keyOf(row: T): string {
    const key = typeof options.rowKey === 'function' ? options.rowKey(row) : (row as Record<string, unknown>)[options.rowKey ?? 'id'];
    if (typeof key !== 'string' && typeof key !== 'number') {
      throw new Error(`[useLtList] A row has no key "${typeof options.rowKey === 'string' ? options.rowKey : 'id'}". Set \`rowKey\` to a unique property or a function.`);
    }
    return String(key);
  }

  function setSelectedOnPage(keys: readonly string[]): void {
    const wanted = new Set(keys);
    const next = new Map(selection.value);
    for (const row of rows.value) {
      const key = keyOf(row);
      if (wanted.has(key)) {
        next.set(key, row);
      } else {
        next.delete(key);
      }
    }
    selection.value = next;
  }

  function toggleSelected(row: T, selected?: boolean): void {
    const key = keyOf(row);
    const next = new Map(selection.value);
    if (selected ?? !next.has(key)) {
      next.set(key, row);
    } else {
      next.delete(key);
    }
    selection.value = next;
  }

  function clearSelection(): void {
    if (selection.value.size > 0) {
      selection.value = new Map();
    }
  }

  const keepsSelection = options.selectionScope === 'all';
  // An action must never reach a row the user no longer sees or can get back to by paging
  watch(
    // A copy: rows removed from the project's array in place leave the array itself the same
    () => [...(keepsSelection && mode === 'client' ? matching.value : rows.value)],
    (reachable) => {
      if (selection.value.size === 0) {
        return;
      }
      const next = new Map<string, T>(keepsSelection && mode === 'server' ? selection.value : []);
      for (const row of reachable) {
        const key = keyOf(row);
        if (selection.value.has(key)) {
          next.set(key, row);
        }
      }
      selection.value = next;
    },
    { flush: 'sync' },
  );
  if (keepsSelection && mode === 'server') {
    // Which selected rows of other pages still match, only the server knows
    watch(searchTerm, clearSelection, { flush: 'sync' });
  }

  return {
    canRefresh: !!(options.fetch ?? options.refresh),
    clearSelection,
    error,
    isSelected: (row) => selection.value.has(keyOf(row)),
    keyOf,
    loading,
    mode,
    page,
    pageCount,
    pageSize,
    query,
    refresh,
    rows,
    search,
    selectedKeys: computed(() => [...selection.value.keys()]),
    selectedRows: computed(() => [...selection.value.values()]),
    setSelectedOnPage,
    setValueResolver: (resolver) => (columnResolver.value = resolver),
    sort,
    state,
    toggleSelected,
    toggleSort,
    total,
  };
}
