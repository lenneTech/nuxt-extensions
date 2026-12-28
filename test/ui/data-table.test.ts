/**
 * `<LtDataTable>` with the real `UTable`: what Nuxt UI does with our columns, states and selection.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef } from 'vue';

import LtDataTable from '../../src/runtime/components/list/LtDataTable.vue';
import { useLtList } from '../../src/runtime/composables/use-lt-list';
import { all, button, cleanup, mount, settle, text, type, until } from './support';

interface Row {
  id: number;
  name: null | string;
  score: number;
}

const make = (count: number): Row[] => Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Row ${index + 1}`, score: (index * 7) % 10 }));
const columns = [
  { accessorKey: 'name', enableSorting: true, header: 'Name' },
  { accessorKey: 'score', enableSorting: true, header: 'Score', sortDescFirst: true },
];
const table = (props: Record<string, unknown>, slots: Record<string, unknown> = {}) => ({ '/': defineComponent({ render: () => h(LtDataTable as never, { columns, searchDebounce: 0, ...props }, slots as never) }), '/rows/:id': { render: () => h('h1', 'Detail') } });
const cells = (column: number) => all('tbody tr').map((row) => text(row.children[column]));
const sorts = () => all('th').map((head) => head.getAttribute('aria-sort'));
const search = () => document.querySelector<HTMLInputElement>('input[name="lt-list-search"]')!;

afterEach(cleanup);

describe('<LtDataTable>', () => {
  it('sorts by the header button and says so with aria-sort', async () => {
    await mount(table({ data: make(5) }));
    expect(sorts()).toEqual(['none', 'none']);
    button('Score').click();
    await settle();
    expect(sorts()).toEqual(['none', 'descending']);
    expect(cells(1)).toEqual(['8', '7', '4', '1', '0']);
    button('Score').click();
    await settle();
    expect(sorts()).toEqual(['none', 'ascending']);
  });

  it('shows a dash for an empty value, and the text of the app config', async () => {
    await mount(table({ data: [{ id: 1, name: ' ', score: 0 }] }));
    expect([cells(0), cells(1)]).toEqual([['–'], ['0']]);
    cleanup();
    await mount(table({ data: [] }), { appConfig: { ltList: { labels: { empty: 'Nothing here' } } } });
    expect(text(document.querySelector('tbody'))).toBe('Nothing here');
  });

  it('tells no data from no results, and clearing the search returns the focus to the field', async () => {
    await mount(table({ data: make(3) }));
    await type(search(), 'xyz');
    await until(() => text(document.querySelector('tbody')).startsWith('Keine Treffer'));
    button('Suche leeren', document.querySelector('tbody')!).click();
    await settle();
    expect(cells(0)).toHaveLength(3);
    expect(document.activeElement).toBe(search());
  });

  it('keeps the selection with the record when rows change', async () => {
    const data = shallowRef(make(3));
    const page = defineComponent({ render: () => h(LtDataTable as never, { columns, data: data.value, selectable: true }, { selection: ({ keys }: { keys: string[] }) => h('output', keys.join()) } as never) });
    await mount({ '/': page });
    all('tbody [role=checkbox]')[1]!.click();
    await settle();
    expect(document.querySelector('thead [role=checkbox]')!.getAttribute('aria-checked')).toBe('mixed');
    data.value = [{ id: 9, name: 'New', score: 1 }, { id: 8, name: 'Newer', score: 1 }, ...make(3)];
    await settle();
    expect(text(document.querySelector('output'))).toBe('2');
    expect(all('tbody tr').map((row) => row.dataset.selected)).toEqual(['false', 'false', 'false', 'true', 'false']);
  });

  it('opens a row with Enter, but not through its checkbox, and only then looks clickable', async () => {
    const onRowClick = vi.fn();
    await mount(table({ data: make(2), onRowClick, selectable: true }));
    all('tbody [role=checkbox]')[0]!.click();
    await settle();
    expect(onRowClick).not.toHaveBeenCalled();
    all('tbody tr')[1]!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    expect(onRowClick.mock.calls[0]![0].row.id).toBe(2);
    cleanup();
    await mount(table({ data: make(2) }));
    expect(all('tbody tr').map((row) => [row.tabIndex, row.dataset.selectable])).toEqual([[-1, 'false'], [-1, 'false']]);
  });

  it('links the first column with rowTo and follows a click anywhere in the row', async () => {
    const router = await mount(table({ data: make(2), rowTo: (row: Row) => `/rows/${row.id}` }));
    expect(all('tbody a').map((link) => link.getAttribute('href'))).toEqual(['/rows/1', '/rows/2']);
    (all('tbody tr')[1]!.children[1] as HTMLElement).click();
    await settle();
    expect(router.currentRoute.value.path).toBe('/rows/2');
  });

  it('keeps the rows when a reload fails, and loads again on request', async () => {
    const down = ref(false);
    const fetch = vi.fn(async () => {
      if (down.value) throw new Error('down');
      return { items: make(2), totalCount: 2 };
    });
    let reload = async () => {};
    const page = defineComponent({
      setup() {
        const list = useLtList<Row>({ fetch });
        reload = list.refresh;
        return () => h(LtDataTable as never, { columns, list });
      },
    });
    await mount({ '/': page });
    down.value = true;
    await reload();
    await settle();
    expect(cells(0)).toHaveLength(2);
    expect(text(document.querySelector('[role=alert]'))).toContain('konnten nicht geladen werden');
    down.value = false;
    button('Erneut versuchen').click();
    await settle();
    expect(document.querySelector('[role=alert]')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('reads, sorts and searches a nested column, quietly where the path leads nowhere', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const data = [{ id: 1, name: 'a' }, { id: 2, name: 'b', profile: { city: 'Ulm' } }, { id: 3, name: 'c', profile: { city: 'Aachen' } }];
    await mount(table({ columns: [{ accessorKey: 'profile.city', enableSorting: true, header: 'City' }], data, searchKeys: ['profile_city'] }));
    button('City').click();
    await settle();
    expect(cells(0)).toEqual(['Aachen', 'Ulm', '–']);
    await type(search(), 'ulm');
    await until(() => cells(0).length === 1);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it.each(['javascript:alert(1)', 'java\tscript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,x', '//evil.example', '/\\\\evil.example', 'https://evil.example/x'])('makes no link of the stored address %j', async (address) => {
    const router = await mount(table({ data: make(1), rowTo: () => address }));
    expect(all('tbody a')).toEqual([]);
    (all('tbody tr')[0]!.children[1] as HTMLElement).click();
    await settle();
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('scrolls inside itself with maxHeight, which the sticky header needs', async () => {
    await mount(table({ data: make(3), maxHeight: '300px' }));
    const box = document.querySelector('table')!.parentElement!;
    expect(box.style.maxHeight).toBe('300px');
    expect(box.className).toContain('overflow-auto');
    expect(document.querySelector('thead')!.className).toContain('sticky');
    cleanup();
    await mount(table({ data: make(3) }));
    expect(document.querySelector('thead')!.className).not.toContain('sticky');
  });

  it('fills its parent with maxHeight 100%', async () => {
    // happy-dom measures 0, and without a height there is never a minimum to leave out
    const measured = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ height: 400 } as DOMRect);
    await mount(table({ data: make(30), pageSize: 10 }));
    expect(document.querySelector('table')!.parentElement!.parentElement!.style.minHeight).toBe('400px');
    cleanup();
    await mount(table({ data: make(30), maxHeight: '100%', pageSize: 10 }));
    const box = document.querySelector('table')!.parentElement!;
    expect(box.style.maxHeight).toBe('100%');
    expect(box.parentElement!.className).toContain('flex-1');
    // A fixed minimum would keep the table from shrinking with a smaller window
    expect(box.parentElement!.style.minHeight).toBe('');
    expect(box.parentElement!.parentElement!.className).toContain('h-full');
    measured.mockRestore();
  });

  it('shows a slot that appears later', async () => {
    const canEdit = ref(false);
    const page = defineComponent({ render: () => h(LtDataTable as never, { columns, data: make(1) }, { $stable: false, ...(canEdit.value ? { 'score-cell': () => h('i', 'edit') } : {}) } as never) });
    await mount({ '/': page });
    canEdit.value = true;
    await settle();
    expect(cells(1)).toEqual(['edit']);
  });

  it('follows another list, with its own selection', async () => {
    const archived = ref(false);
    const page = defineComponent({
      setup() {
        const first = useLtList<Row>({ data: make(2) });
        const second = useLtList<Row>({ data: [{ id: 7, name: 'Old', score: 1 }], rowKey: (row) => `old-${row.id}` });
        return () => h(LtDataTable as never, { columns, list: archived.value ? second : first, selectable: true }, { selection: ({ keys }: { keys: string[] }) => h('output', keys.join()) } as never);
      },
    });
    await mount({ '/': page });
    all('tbody [role=checkbox]')[0]!.click();
    await settle();
    archived.value = true;
    await settle();
    expect(cells(1)).toEqual(['Old']);
    expect(document.querySelector('output')).toBeNull();
    all('tbody [role=checkbox]')[0]!.click();
    await settle();
    expect(text(document.querySelector('output'))).toBe('old-7');
    expect(all('tbody tr').map((row) => row.dataset.selected)).toEqual(['true']);
  });

  it('offers to try again only where that does something', async () => {
    const refresh = vi.fn();
    const page = (options: object) =>
      defineComponent({
        setup() {
          const list = useLtList<Row>({ data: [], error: new Error('down'), ...options });
          return () => h(LtDataTable as never, { columns, list });
        },
      });
    await mount({ '/': page({}) });
    expect(text(document.querySelector('[role=alert]'))).toBe('Die Daten konnten nicht geladen werden.');
    cleanup();
    await mount({ '/': page({ refresh }) });
    button('Erneut versuchen').click();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('passes the row to the slots of the page', async () => {
    await mount(table({ data: make(1) }, { 'name-cell': ({ row }: { row: { original: Row } }) => h('b', `#${row.original.id}`) }));
    expect(text(document.querySelector('tbody b'))).toBe('#1');
  });
});
