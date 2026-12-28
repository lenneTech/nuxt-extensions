/**
 * `useLtList()`: one query per user action, answers in the wrong order, the four states without
 * rows, and a selection that never holds a row the user cannot see.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, watch, type EffectScope } from 'vue';

import type { LtListOptions, LtListQuery, LtListResult } from '../src/runtime/types/list';

import { useLtList } from '../src/runtime/composables/use-lt-list';
import { resetStubReactiveStores, setStubLtListAppConfig } from './stubs/imports';

interface Row {
  id: number;
  name: string;
}

const make = (count: number, from = 1): Row[] => Array.from({ length: count }, (_, index) => ({ id: index + from, name: `Row ${index + from}` }));

let scope: EffectScope;
const setup = <T extends object>(options: LtListOptions<T>) => scope.run(() => useLtList<T>(options))!;

/** A `fetch` whose answers the test releases itself */
function manualFetch() {
  const calls: Array<{ query: LtListQuery; reject: (error: Error) => void; resolve: (result: LtListResult<Row>) => void; signal: AbortSignal }> = [];
  return {
    calls,
    fetch: (query: LtListQuery, { signal }: { signal: AbortSignal }) => new Promise<LtListResult<Row>>((resolve, reject) => calls.push({ query, reject, resolve, signal })),
  };
}
const settle = async () => {
  for (let index = 0; index < 5; index++) await nextTick();
};

beforeEach(() => {
  vi.useFakeTimers();
  resetStubReactiveStores();
  scope = effectScope();
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});

describe('client mode', () => {
  it('searches and sorts all rows before it pages them', async () => {
    const list = setup({ data: make(30), pageSize: 10 });
    list.toggleSort('id', 'desc');
    expect(list.rows.value.map((row) => row.id)).toEqual([30, 29, 28, 27, 26, 25, 24, 23, 22, 21]);
    list.search.value = 'Row 2';
    await nextTick();
    vi.advanceTimersByTime(300);
    expect(list.total.value).toBe(11);
    expect(list.pageCount.value).toBe(2);
  });

  it('starts at page 1 again after a search, a sort and a new page size', async () => {
    const list = setup({ data: make(100), pageSize: 10 });
    list.page.value = 4;
    list.toggleSort('name');
    expect(list.page.value).toBe(1);
    list.page.value = 4;
    list.pageSize.value = 20;
    expect(list.page.value).toBe(1);
    list.page.value = 4;
    list.search.value = 'Row';
    await nextTick();
    vi.advanceTimersByTime(300);
    expect(list.page.value).toBe(1);
  });

  it('shows the new last page when the last one disappears', async () => {
    const data = ref(make(21));
    const list = setup({ data, pageSize: 10 });
    list.page.value = 3;
    data.value = make(20);
    await nextTick();
    expect(list.page.value).toBe(2);
  });

  it('turns the direction with the second click, from the direction the column starts with', () => {
    const list = setup({ data: make(3) });
    list.toggleSort('id', 'desc');
    expect(list.sort.value).toEqual({ column: 'id', direction: 'desc' });
    list.toggleSort('id', 'desc');
    expect(list.sort.value).toEqual({ column: 'id', direction: 'asc' });
    list.toggleSort('name');
    expect(list.sort.value).toEqual({ column: 'name', direction: 'asc' });
  });

  it('takes defaults from app.config, the option wins', () => {
    setStubLtListAppConfig({ pageSize: 5 });
    expect(setup({ data: make(10) }).rows.value).toHaveLength(5);
    expect(setup({ data: make(10), pageSize: false }).rows.value).toHaveLength(10);
  });
});

describe('states', () => {
  it('tells loading, error, empty, no results and ready apart', async () => {
    const data = ref<Row[] | undefined>();
    const loading = ref(true);
    const error = ref<unknown>();
    const list = setup({ data, error, loading });
    expect(list.state.value).toBe('loading');
    loading.value = false;
    error.value = new Error('x');
    expect(list.state.value).toBe('error');
    error.value = undefined;
    expect(list.state.value).toBe('empty');
    data.value = make(2);
    expect(list.state.value).toBe('ready');
    list.search.value = 'nothing';
    await nextTick();
    vi.advanceTimersByTime(300);
    expect(list.state.value).toBe('noResults');
  });

  it('keeps the rows on screen during a reload and after a failed one', async () => {
    const { calls, fetch } = manualFetch();
    const list = setup({ fetch });
    expect(list.state.value).toBe('loading');
    calls[0]!.resolve({ items: make(2), totalCount: 2 });
    await settle();
    void list.refresh();
    expect(list.state.value).toBe('ready');
    expect(list.loading.value).toBe(true);
    calls[1]!.reject(new Error('down'));
    await settle();
    expect(list.state.value).toBe('ready');
    expect(list.error.value).toBeInstanceOf(Error);
    expect(list.loading.value).toBe(false);
  });
});

describe('server mode', () => {
  it('waits for a pause in typing and sends one request, back on page 1', async () => {
    const { calls, fetch } = manualFetch();
    const list = setup({ fetch, pageSize: 10 });
    calls[0]!.resolve({ items: make(10), totalCount: 50 });
    await settle();
    list.page.value = 3;
    await settle();
    calls[1]!.resolve({ items: make(10, 21), totalCount: 50 });
    await settle();
    for (const text of ['a', 'an', ' ann ']) {
      list.search.value = text;
      await nextTick();
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(300);
    await settle();
    expect(calls.map((call) => [call.query.page, call.query.search])).toEqual([
      [1, ''],
      [3, ''],
      [1, 'ann'],
    ]);
  });

  it('drops an answer that a newer request has overtaken and cancels its request', async () => {
    const { calls, fetch } = manualFetch();
    const list = setup({ fetch, pageSize: 1 });
    calls[0]!.resolve({ items: make(1), totalCount: 3 });
    await settle();
    list.page.value = 2;
    await settle();
    list.page.value = 3;
    await settle();
    expect(calls[1]!.signal.aborted).toBe(true);
    calls[2]!.resolve({ items: make(1, 3), totalCount: 3 });
    await settle();
    calls[1]!.resolve({ items: make(1, 2), totalCount: 3 });
    await settle();
    expect(list.rows.value.map((row) => row.id)).toEqual([3]);
  });

  it('does not report the cancelled request as an error', async () => {
    const { calls, fetch } = manualFetch();
    const list = setup({ fetch, pageSize: 1 });
    void list.refresh();
    calls[0]!.reject(new DOMException('aborted', 'AbortError'));
    await settle();
    expect(list.error.value).toBeUndefined();
    expect(list.loading.value).toBe(true);
  });

  it('leaves the order of the rows to the server and changes a watched query once per action', async () => {
    const data = ref(make(3).reverse());
    const list = setup({ data, pageSize: 3, total: 9 });
    const seen: LtListQuery[] = [];
    scope.run(() => watch(list.query, (query) => seen.push(query)));
    list.page.value = 2;
    await nextTick();
    list.toggleSort('name');
    await nextTick();
    expect(seen).toEqual([
      { page: 2, pageSize: 3, search: '' },
      { page: 1, pageSize: 3, search: '', sort: { column: 'name', direction: 'asc' } },
    ]);
    expect(list.rows.value.map((row) => row.id)).toEqual([3, 2, 1]);
    expect(list.pageCount.value).toBe(3);
  });

  it('cancels the running request when its component goes away', () => {
    const { calls, fetch } = manualFetch();
    setup({ fetch });
    scope.stop();
    expect(calls[0]!.signal.aborted).toBe(true);
  });
});

describe('selection', () => {
  it('belongs to the record, not to the position', async () => {
    const data = ref(make(3));
    const list = setup({ data });
    list.toggleSelected(data.value[1]!);
    data.value = [{ id: 9, name: 'New' }, ...make(3)];
    await nextTick();
    expect(list.selectedKeys.value).toEqual(['2']);
  });

  it('holds the fresh record after a reload', () => {
    const data = ref(make(1));
    const list = setup({ data });
    list.toggleSelected(data.value[0]!);
    data.value = [{ id: 1, name: 'Renamed' }];
    expect(list.selectedRows.value).toEqual([{ id: 1, name: 'Renamed' }]);
  });

  it.each([{ pageSize: false as const }, { selectionScope: 'all' as const }])('drops a record deleted from the array in place (%o)', (options) => {
    const data = ref(make(3));
    const list = setup({ data, ...options });
    list.toggleSelected(data.value[1]!);
    data.value.splice(1, 1);
    expect(list.selectedKeys.value).toEqual([]);
  });

  it('ends with the page by default', () => {
    const list = setup({ data: make(20), pageSize: 10 });
    list.setSelectedOnPage(['1', '2']);
    list.page.value = 2;
    expect(list.selectedKeys.value).toEqual([]);
  });

  it('survives paging with scope all, and a search drops what it hides', async () => {
    const list = setup({ data: make(20), pageSize: 10, selectionScope: 'all' });
    list.setSelectedOnPage(['1', '2']);
    list.page.value = 2;
    list.setSelectedOnPage(['12']);
    expect(list.selectedKeys.value).toEqual(['1', '2', '12']);
    list.search.value = 'Row 12';
    await nextTick();
    vi.advanceTimersByTime(300);
    expect(list.selectedKeys.value).toEqual(['12']);
  });

  it('refuses a row without a key', () => {
    const list = setup({ data: [{ name: 'x' }] });
    expect(() => list.toggleSelected({ name: 'x' })).toThrow('rowKey');
  });
});
