<script setup lang="ts" generic="T extends object">
/**
 * Table for a `useLtList()` list, on top of Nuxt UI's `UTable`.
 *
 * What it adds to `UTable`: search, server-side sort and paging, a selection bound to the record,
 * and separate states for loading, no data, no results and errors. Registered by the module only
 * with Nuxt UI >= 4.13 (keyboard access to rows, `aria-sort`).
 */
import type { TableColumn, TableRow } from '@nuxt/ui';
import type { Component, VNode } from 'vue';

import type { LtList, LtListAppConfig, LtListLabels, LtListValueResolver } from '../../types/list';

import UButton from '@nuxt/ui/components/Button.vue';
import UCheckbox from '@nuxt/ui/components/Checkbox.vue';
import UInput from '@nuxt/ui/components/Input.vue';
import ULink from '@nuxt/ui/components/Link.vue';
import UPagination from '@nuxt/ui/components/Pagination.vue';
import USelect from '@nuxt/ui/components/Select.vue';
import UTable from '@nuxt/ui/components/Table.vue';
import { computed, h, nextTick, ref, useSlots, useTemplateRef, watch } from 'vue';

import { navigateTo, useAppConfig, useNuxtApp } from '#imports';
import { useLtList } from '../../composables/use-lt-list';
import { ltI18nText } from '../../lib/i18n-text';
import { isLtEmptyValue, ltValueAtPath } from '../../lib/list';

/** Stands for the app's own origin; `.invalid` can never be a real host */
const APP_BASE = 'http://lt-app.invalid';
const SELECT_COLUMN = '__lt-select';

/**
 * For `h()`: with Nuxt's `experimental.typedPages`, `to` is a union of every route of the app, and
 * `h(UButton, …)` / `h(ULink, …)` fail the type check in an app with many pages (TS2590).
 */
const ButtonComponent = UButton as unknown as Component;
const LinkComponent = ULink as unknown as Component;

const props = withDefaults(
  defineProps<{
    /** Name of the table for screen readers */
    caption?: string;
    /** Columns of `UTable`. `enableSorting: true` with a text header makes a column sortable, `sortDescFirst` starts descending */
    columns: TableColumn<T>[];
    /** All rows, for a table without an own `useLtList()` */
    data?: readonly T[];
    /** Texts that replace the defaults. `[count]`, `[from]`, `[to]` and `[total]` stand for values */
    labels?: Partial<LtListLabels>;
    list?: LtList<T>;
    /** Loading state for `data` */
    loading?: boolean;
    /** Height (`60vh`) from which the rows scroll inside the table while the header stays visible. `100%` fills the parent, which needs a height of its own. Default: the table grows with its rows */
    maxHeight?: string;
    /** `@row-click`: a row was clicked or opened with Enter. A prop, so that rows only look clickable when something listens */
    onRowClick?: (payload: { event: Event; row: T }) => void;
    /** Rows per page for `data`, `false` shows all */
    pageSize?: false | number;
    /** Offers a choice of page sizes */
    pageSizes?: number[];
    /** Property that identifies a row of `data`. Default `id` */
    rowKey?: string;
    /** Path of the page a row leads to; other addresses are ignored. The first column becomes a real link, a click anywhere in the row follows it */
    rowTo?: (row: T) => string | undefined;
    /** Shows the search field */
    searchable?: boolean;
    /** Columns the search looks at, for `data` */
    searchKeys?: string[];
    /** Shows a checkbox per row */
    selectable?: boolean;
  }>(),
  { loading: false, maxHeight: undefined, pageSize: undefined, searchable: true, selectable: false },
);

// Written out: inferred, the packed types would import `@tanstack/table-core`, which a project does not have
defineSlots<
  {
    [name: `${string}-cell`]: (props: { getValue: () => unknown; row: TableRow<T> }) => unknown;
    [name: `${string}-footer` | `${string}-header`]: (props: { column: { id: string } }) => unknown;
  } & {
    empty?: () => unknown;
    error?: (props: { error: unknown; retry: () => Promise<void> }) => unknown;
    loading?: () => unknown;
    'no-results'?: (props: { clear: () => void; search: string }) => unknown;
    /** Actions for the selected rows */
    selection?: (props: { clear: () => void; keys: readonly string[]; rows: readonly T[] }) => unknown;
    /** Beside the search field */
    toolbar?: (props: { list: LtList<T> }) => unknown;
  }
>();
const slots = useSlots();
const nuxtApp = useNuxtApp();
const appConfig = (useAppConfig() as { ltList?: LtListAppConfig }).ltList ?? {};

const ownList = useLtList<T>({
  data: () => props.data,
  loading: () => props.loading,
  pageSize: props.pageSize,
  rowKey: props.rowKey as keyof T & string,
  searchKeys: props.searchKeys,
}) as LtList<T>;
/** A page may switch between lists, such as the active and the archived records */
const list = computed(() => props.list ?? ownList);

// ============================================================================
// Texts
// ============================================================================
const t = (key: string, fallback: string): string => ltI18nText(nuxtApp, key, fallback);

const texts = computed<LtListLabels>(() => ({
  clearSearch: t('lt.list.clearSearch', 'Suche leeren'),
  empty: t('lt.list.empty', 'Keine Daten vorhanden'),
  error: t('lt.list.error', 'Die Daten konnten nicht geladen werden.'),
  loading: t('lt.list.loading', 'Daten werden geladen …'),
  noResults: t('lt.list.noResults', 'Keine Treffer für diese Suche'),
  pageSize: t('lt.list.pageSize', 'Einträge pro Seite'),
  range: t('lt.list.range', '[from]–[to] von [total]'),
  retry: t('lt.list.retry', 'Erneut versuchen'),
  search: t('lt.list.search', 'Suchen'),
  selectAll: t('lt.list.selectAll', 'Alle Zeilen dieser Seite auswählen'),
  selectRow: t('lt.list.selectRow', 'Zeile auswählen'),
  selected: t('lt.list.selected', '[count] ausgewählt'),
  ...appConfig.labels,
  ...props.labels,
}));

function fill(text: string, values: Record<string, number>): string {
  return text.replace(/\[(\w+)\]/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

const rangeText = computed(() => {
  const size = list.value.pageSize.value;
  const from = size === 0 ? 1 : (list.value.page.value - 1) * size + 1;
  return fill(texts.value.range, { from, to: from + list.value.rows.value.length - 1, total: list.value.total.value });
});

// ============================================================================
// Columns
// ============================================================================
interface AccessibleColumn {
  accessorFn?: (row: T, index: number) => unknown;
  accessorKey?: string;
  cell?: unknown;
  enableSorting?: boolean;
  header?: unknown;
  id?: string;
  sortDescFirst?: boolean;
}

/** The id TanStack gives a column: a nested key `a.b` becomes `a_b` */
function columnId(column: AccessibleColumn): string {
  return column.id ?? column.accessorKey?.replaceAll('.', '_') ?? (typeof column.header === 'string' ? column.header : '');
}

const resolveValue: LtListValueResolver<T> = (row, id) => {
  const column = (props.columns as AccessibleColumn[]).find((candidate) => columnId(candidate) === id);
  return column?.accessorFn ? column.accessorFn(row, 0) : ltValueAtPath(row, column?.accessorKey ?? id);
};
watch(list, (current) => current.setValueResolver(resolveValue), { immediate: true });

/** First column with data, which carries the link of the row */
const linkColumnId = computed(() => (props.rowTo && props.columns[0] ? columnId(props.columns[0] as AccessibleColumn) : undefined));

function sortButton(column: AccessibleColumn, id: string, label: string): VNode {
  const active = list.value.sort.value?.column === id ? list.value.sort.value.direction : undefined;
  return h(ButtonComponent, {
    class: '-mx-2.5',
    color: 'neutral',
    label,
    onClick: () => list.value.toggleSort(id, column.sortDescFirst ? 'desc' : 'asc'),
    trailingIcon: active === 'asc' ? 'i-lucide-arrow-up' : active === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up-down',
    variant: 'ghost',
  });
}

/**
 * Target of a row, if it is a page of this app. A project may return a stored address, and as a link
 * `javascript:…` would run in the session of whoever clicks it; Vue and `ULink` render it as it is.
 */
function rowTarget(row: T): string | undefined {
  const to = props.rowTo?.(row);
  // The URL parser sees through `java\tscript:`, `//host` and `/\\host`, a pattern would not
  if (!to || !URL.canParse(to, APP_BASE) || new URL(to, APP_BASE).origin !== APP_BASE) {
    return undefined;
  }
  return to;
}

function withRowLink(content: unknown, row: T): unknown {
  const to = rowTarget(row);
  // Not in the tab order: the row itself already is, and Enter opens it
  return to ? h(LinkComponent, { class: 'hover:underline', tabindex: -1, to }, { default: () => content }) : content;
}

const tableColumns = computed<TableColumn<T>[]>(() => {
  const columns = (props.columns as AccessibleColumn[]).map((column) => {
    const id = columnId(column);
    const render = typeof column.cell === 'function' ? (column.cell as (context: unknown) => unknown) : undefined;
    // TanStack warns about every row in which a nested key leads nowhere
    const nested = !column.accessorFn && column.accessorKey?.includes('.');
    return {
      ...column,
      ...(nested ? { accessorFn: (row: T) => ltValueAtPath(row, column.accessorKey!), accessorKey: undefined } : {}),
      cell: (context: { getValue: () => unknown; row: { original: T } }) => {
        const value = render ? render(context) : (column.cell ?? context.getValue());
        const content = isLtEmptyValue(value) ? (appConfig.emptyCell ?? '–') : render || column.cell ? value : String(value);
        return id === linkColumnId.value ? withRowLink(content, context.row.original) : content;
      },
      // `UTable` sets `aria-sort` only for an explicit `true`
      enableSorting: column.enableSorting === true,
      header: column.enableSorting && typeof column.header === 'string' ? () => sortButton(column, id, column.header as string) : column.header,
      id,
    };
  });
  if (props.selectable) {
    columns.unshift({
      cell: ({ row }: { row: { original: T } }) =>
        h(UCheckbox, {
          'aria-label': texts.value.selectRow,
          modelValue: list.value.isSelected(row.original),
          'onUpdate:modelValue': (value: unknown) => list.value.toggleSelected(row.original, value === true),
        }),
      enableSorting: false,
      header: () =>
        h(UCheckbox, {
          'aria-label': texts.value.selectAll,
          modelValue: pageSelection.value,
          'onUpdate:modelValue': (value: unknown) => list.value.setSelectedOnPage(value === true ? list.value.rows.value.map(list.value.keyOf) : []),
        }),
      id: SELECT_COLUMN,
    } as never);
  }
  return columns as unknown as TableColumn<T>[];
});

const pageSelection = computed<'indeterminate' | boolean>(() => {
  const selected = list.value.rows.value.filter(list.value.isSelected).length;
  return selected === 0 ? false : selected === list.value.rows.value.length ? true : 'indeterminate';
});

/** Cell, header and footer slots of the page, without those that belong to this component */
function columnSlots(): `${string}-cell`[] {
  // Not a computed: slots are not reactive, one that a `v-if` adds later would stay missing
  return Object.keys(slots).filter((name): name is `${string}-cell` => /-(?:cell|footer|header)$/.test(name));
}

// ============================================================================
// Table state
// ============================================================================
const sorting = computed({
  get: () => (list.value.sort.value ? [{ desc: list.value.sort.value.direction === 'desc', id: list.value.sort.value.column }] : []),
  // A header with an own button calls TanStack's `toggleSorting`
  set: (value) => {
    const first = value?.[0];
    list.value.sort.value = first ? { column: first.id, direction: first.desc ? 'desc' : 'asc' } : undefined;
  },
});
const rowSelection = computed({
  get: () => Object.fromEntries(list.value.selectedKeys.value.map((key) => [key, true])),
  set: (value) => list.value.setSelectedOnPage(Object.keys(value ?? {}).filter((key) => value?.[key])),
});

// ============================================================================
// Rows
// ============================================================================
function onSelect(event: Event, row: TableRow<T>): void {
  props.onRowClick?.({ event, row: row.original });
  const to = rowTarget(row.original);
  if (!to) {
    return;
  }
  const { ctrlKey, metaKey } = event as MouseEvent;
  void navigateTo(to, ctrlKey || metaKey ? { open: { target: '_blank' } } : {});
}

// A short last page must not make everything below the table jump up
const tableElement = useTemplateRef<HTMLElement>('tableElement');
const fullHeight = ref(0);
watch(
  [() => list.value.rows.value, () => list.value.pageSize.value],
  async ([, size], previous) => {
    if (size !== previous?.[1]) {
      fullHeight.value = 0;
    }
    await nextTick();
    if (size > 0 && list.value.rows.value.length === size) {
      fullHeight.value = tableElement.value?.firstElementChild?.getBoundingClientRect().height ?? 0;
    }
  },
  { immediate: true },
);
/** `UTable` before 4.13 takes no readonly rows, and a vendored project type-checks this file with any version */
const tableRows = computed(() => list.value.rows.value as T[]);
const fillsParent = computed(() => props.maxHeight === '100%');
const minHeight = computed(() => (!fillsParent.value && list.value.pageCount.value > 1 && fullHeight.value > 0 ? `${fullHeight.value}px` : undefined));

// ============================================================================
// Search
// ============================================================================
const toolbar = useTemplateRef<HTMLElement>('toolbar');

function clearSearch(): void {
  list.value.search.value = '';
  // The button is gone now; without this the focus would jump to the start of the page
  toolbar.value?.querySelector('input')?.focus();
}
</script>

<template>
  <div class="flex w-full flex-col gap-3" :class="{ 'h-full min-h-0': fillsParent }">
    <div v-if="searchable || $slots.toolbar" ref="toolbar" class="flex flex-wrap items-center gap-2">
      <UInput
        v-if="searchable"
        v-model="list.search.value"
        :aria-label="texts.search"
        class="w-full sm:w-64"
        icon="i-lucide-search"
        name="lt-list-search"
        :placeholder="texts.search"
        type="text"
      >
        <template v-if="list.search.value" #trailing>
          <UButton :aria-label="texts.clearSearch" class="-me-1.5" color="neutral" icon="i-lucide-x" size="sm" variant="link" @click="clearSearch" />
        </template>
      </UInput>
      <slot name="toolbar" :list="list" />
    </div>

    <div v-if="list.selectedKeys.value.length > 0" class="flex flex-wrap items-center gap-3 text-sm">
      <span role="status">{{ fill(texts.selected, { count: list.selectedKeys.value.length }) }}</span>
      <slot name="selection" :clear="list.clearSelection" :keys="list.selectedKeys.value" :rows="list.selectedRows.value" />
    </div>

    <!-- With rows on screen a failed reload is a notice, the rows stay -->
    <div v-if="list.error.value && list.state.value === 'ready'" class="flex flex-wrap items-center gap-3 text-sm text-error" role="alert">
      <slot name="error" :error="list.error.value" :retry="list.refresh">
        {{ texts.error }}
        <UButton v-if="list.canRefresh" color="neutral" :label="texts.retry" size="sm" variant="outline" @click="list.refresh()" />
      </slot>
    </div>

    <div ref="tableElement" :class="{ 'min-h-0 flex-1': fillsParent }" :style="{ minHeight }">
      <UTable
        v-model:row-selection="rowSelection"
        v-model:sorting="sorting"
        :caption="caption"
        :columns="tableColumns"
        :data="tableRows"
        :get-row-id="(row) => list.keyOf(row)"
        :loading="list.loading.value"
        :sorting-options="{ enableMultiSort: false, manualSorting: true }"
        :sticky="!!maxHeight"
        :style="{ maxHeight }"
        :ui="{ caption: 'sr-only', tr: 'data-[selectable=true]:cursor-pointer' }"
        v-bind="onRowClick || rowTo ? { onSelect } : {}"
      >
        <template v-for="name in columnSlots()" :key="name" #[name]="context">
          <slot :name="name" v-bind="context" />
        </template>
        <template #loading>
          <slot name="loading">
            <span role="status">{{ texts.loading }}</span>
          </slot>
        </template>
        <template #empty>
          <div v-if="list.state.value === 'error'" class="flex flex-col items-center gap-3" role="alert">
            <slot name="error" :error="list.error.value" :retry="list.refresh">
              {{ texts.error }}
              <UButton v-if="list.canRefresh" color="neutral" :label="texts.retry" size="sm" variant="outline" @click="list.refresh()" />
            </slot>
          </div>
          <div v-else-if="list.state.value === 'noResults'" class="flex flex-col items-center gap-3" role="status">
            <slot name="no-results" :clear="clearSearch" :search="list.query.value.search">
              {{ texts.noResults }}
              <UButton color="neutral" :label="texts.clearSearch" size="sm" variant="outline" @click="clearSearch" />
            </slot>
          </div>
          <slot v-else name="empty">{{ texts.empty }}</slot>
        </template>
      </UTable>
    </div>

    <div v-if="list.pageSize.value > 0 && (list.pageCount.value > 1 || pageSizes) && list.rows.value.length > 0" class="flex flex-wrap items-center justify-between gap-3">
      <span class="text-sm text-muted" role="status">{{ rangeText }}</span>
      <div class="flex flex-wrap items-center gap-3">
        <!-- An own width: many projects make every select `w-full` in app.config, which pushed the pages into a second line -->
        <USelect v-if="pageSizes" v-model="list.pageSize.value" :aria-label="texts.pageSize" class="w-20" :items="pageSizes" />
        <UPagination v-if="list.pageCount.value > 1" v-model:page="list.page.value" :items-per-page="list.pageSize.value" :total="list.total.value" />
      </div>
    </div>
  </div>
</template>
