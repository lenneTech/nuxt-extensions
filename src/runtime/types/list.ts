/**
 * Types of `useLtList()` and `<LtDataTable>`
 */

import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue';

/** Sort direction */
export type LtListSortDirection = 'asc' | 'desc';

/** The active sort: one column, one direction */
export interface LtListSort {
  /** Column id, as in the table's columns */
  column: string;
  direction: LtListSortDirection;
}

/** What a list currently asks for. In server mode this is the request, in client mode it is applied to the rows */
export interface LtListQuery {
  /** 1-based */
  page: number;
  /** Rows per page; `0` without pagination */
  pageSize: number;
  /** Trimmed and debounced, `''` without a search */
  search: string;
  sort?: LtListSort;
}

/** One page of rows, as `fetch` returns it */
export interface LtListResult<T> {
  items: readonly T[];
  /** Matching rows over all pages */
  totalCount: number;
}

/** Column id of a row value: the property path of an accessor */
export type LtListValueResolver<T> = (row: T, column: string) => unknown;

export interface LtListOptions<T> {
  /** All rows (client mode), or the rows of the current page (server mode without `fetch`) */
  data?: MaybeRefOrGetter<null | readonly T[] | undefined>;
  /** Where empty values go when sorting on the client, in both directions. Default `last` */
  emptyValues?: 'first' | 'last';
  /** Load error of a list that brings its own `data` */
  error?: MaybeRefOrGetter<unknown>;
  /**
   * Loads one page (server mode). Runs in the browser after mount and on every change of the query.
   * An answer that a newer request has overtaken is dropped; `signal` cancels the request itself.
   */
  fetch?: (query: LtListQuery, context: { signal: AbortSignal }) => Promise<LtListResult<T>>;
  /** Value of a column for search and sort on the client. Default: what the table's column accesses, else the property path */
  getValue?: LtListValueResolver<T>;
  /** Loading state of a list that brings its own `data` */
  loading?: MaybeRefOrGetter<boolean | undefined>;
  /** Language of the client sort. Default: the i18n locale, else `de` */
  locale?: string;
  /** Default: `server` with `fetch` or `total`, else `client` */
  mode?: 'client' | 'server';
  /** Rows per page, `false` shows all rows. Default 25 */
  pageSize?: false | number;
  /** Loads a list again that brings its own `data`, such as `refresh` of `useAsyncData()`. Without it and without `fetch` there is no "try again" */
  refresh?: () => unknown;
  /** Property or function that identifies a row. Default `id`. A row without a key throws: selection by position hits other rows after a reload */
  rowKey?: ((row: T) => number | string) | (keyof T & string);
  /** Waiting time after a keystroke in ms. Default 300 */
  searchDebounce?: number;
  /** Columns the client search looks at. Default: all string and number properties of the row */
  searchKeys?: readonly string[];
  /** Extra text per row the client search also matches, for values that have no column */
  searchText?: (row: T) => null | string | undefined;
  /** `page` (default): only visible rows stay selected. `all`: the selection survives paging, and a search drops what it hides */
  selectionScope?: 'all' | 'page';
  /** Sort at the start */
  sort?: LtListSort;
  /** Matching rows over all pages, for server mode without `fetch` */
  total?: MaybeRefOrGetter<number | undefined>;
}

/**
 * What a list shows. `ready` has rows, also while a reload runs or after one failed.
 * `empty` has no data at all, `noResults` has none for the current search.
 */
export type LtListState = 'empty' | 'error' | 'loading' | 'noResults' | 'ready';

export interface LtList<T> {
  /** `refresh()` does something: the list has `fetch` or `refresh` */
  canRefresh: boolean;
  clearSelection: () => void;
  error: ComputedRef<unknown>;
  isSelected: (row: T) => boolean;
  keyOf: (row: T) => string;
  /** A request is running; rows may still be shown */
  loading: ComputedRef<boolean>;
  mode: 'client' | 'server';
  page: Ref<number>;
  pageCount: ComputedRef<number>;
  pageSize: Ref<number>;
  /** Changes once per user action; in server mode without `fetch`, watch it to reload */
  query: ComputedRef<LtListQuery>;
  /** Load again with the same query: `fetch`, else `refresh` of the options */
  refresh: () => Promise<void>;
  /** Rows of the current page */
  rows: ComputedRef<readonly T[]>;
  /** What the user typed, not yet trimmed or debounced */
  search: Ref<string>;
  selectedKeys: ComputedRef<readonly string[]>;
  selectedRows: ComputedRef<readonly T[]>;
  /** Replace the selection of the visible rows, keeping selected rows of other pages */
  setSelectedOnPage: (keys: readonly string[]) => void;
  /** Used by `<LtDataTable>` so that search and sort see the value a column accesses. `getValue` wins */
  setValueResolver: (resolver: LtListValueResolver<T>) => void;
  sort: Ref<LtListSort | undefined>;
  state: ComputedRef<LtListState>;
  toggleSelected: (row: T, selected?: boolean) => void;
  /** First click `first` (default `asc`), then the other direction */
  toggleSort: (column: string, first?: LtListSortDirection) => void;
  /** Matching rows over all pages */
  total: ComputedRef<number>;
}

/** REST parameters of a list request */
export interface LtListParams {
  limit?: number;
  offset?: number;
  search?: string;
  /** `field:asc` or `field:desc` */
  sort?: string;
}

/** Texts of `<LtDataTable>`. Values stand in square brackets, because i18n reads curly ones as its own */
export interface LtListLabels {
  clearSearch: string;
  empty: string;
  error: string;
  loading: string;
  noResults: string;
  pageSize: string;
  /** `[from]`, `[to]`, `[total]` */
  range: string;
  retry: string;
  search: string;
  selectAll: string;
  selectRow: string;
  /** `[count]` */
  selected: string;
}

/** Project-wide defaults, `app.config.ts` key `ltList` */
export interface LtListAppConfig {
  /** Shown for an empty value. Default `–` */
  emptyCell?: string;
  emptyValues?: 'first' | 'last';
  labels?: Partial<LtListLabels>;
  pageSize?: false | number;
  searchDebounce?: number;
}
