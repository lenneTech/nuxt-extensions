/**
 * Pure parts of `useLtList()`: search, sort and the REST parameters.
 */

import { describe, expect, it } from 'vitest';

import { isLtEmptyValue, ltValueAtPath, searchLtRows, sortLtRows, toLtListParams } from '../src/runtime/lib/list';

interface Row {
  id: number;
  name?: null | string;
  profile?: { city?: string };
  score?: null | number;
}

const getValue = (row: Row, column: string) => ltValueAtPath(row, column);
const ids = (rows: readonly Row[]) => rows.map((row) => row.id);

describe('sortLtRows', () => {
  const rows: Row[] = [
    { id: 1, name: 'Zebra', score: 10 },
    { id: 2, name: '', score: null },
    { id: 3, name: 'Äpfel', score: 9 },
    { id: 4, name: 'apfel 10', score: 0 },
    { id: 5, name: 'Apfel 9' },
  ];

  it('sorts umlauts and numbers in text the way a German reader expects', () => {
    expect(ids(sortLtRows(rows, { column: 'name', direction: 'asc' }, { getValue }))).toEqual([3, 5, 4, 1, 2]);
  });

  it('keeps empty values last in both directions, and 0 is not empty', () => {
    expect(ids(sortLtRows(rows, { column: 'score', direction: 'asc' }, { getValue }))).toEqual([4, 3, 1, 2, 5]);
    expect(ids(sortLtRows(rows, { column: 'score', direction: 'desc' }, { getValue }))).toEqual([1, 3, 4, 2, 5]);
  });

  it('puts empty values first on request', () => {
    expect(ids(sortLtRows(rows, { column: 'score', direction: 'desc' }, { emptyValues: 'first', getValue }))).toEqual([2, 5, 1, 3, 4]);
  });

  it('sorts dates by time and leaves the input alone', () => {
    const dates = [
      { id: 1, at: new Date('2026-10-01') },
      { id: 2, at: new Date('2026-02-01') },
    ];
    expect(sortLtRows(dates, { column: 'at', direction: 'asc' }, { getValue: (row) => row.at }).map((row) => row.id)).toEqual([2, 1]);
    expect(dates.map((row) => row.id)).toEqual([1, 2]);
  });
});

describe('searchLtRows', () => {
  const rows: Row[] = [
    { id: 11, name: 'Anna', profile: { city: 'Köln' } },
    { id: 12, name: 'Bernd', profile: {} },
  ];

  it('ignores case and surrounding blanks, and blank text filters nothing', () => {
    expect(ids(searchLtRows(rows, '  ANNA ', { getValue }))).toEqual([11]);
    expect(searchLtRows(rows, '   ', { getValue })).toBe(rows);
  });

  it('searches the named columns only, nested ones included', () => {
    expect(ids(searchLtRows(rows, 'köln', { getValue, keys: ['profile.city'] }))).toEqual([11]);
    expect(ids(searchLtRows(rows, 'anna', { getValue, keys: ['profile.city'] }))).toEqual([]);
  });

  it('adds the extra text of a row', () => {
    expect(ids(searchLtRows(rows, '0171', { getValue, keys: ['name'], text: (row) => (row.id === 12 ? '0171 5' : null) }))).toEqual([12]);
  });
});

describe('toLtListParams', () => {
  it('turns page and size into limit and offset and maps the sort field', () => {
    expect(toLtListParams({ page: 3, pageSize: 25, search: 'a', sort: { column: 'name', direction: 'desc' } }, { name: 'lastName' })).toEqual({
      limit: 25,
      offset: 50,
      search: 'a',
      sort: 'lastName:desc',
    });
  });

  it('leaves out what is not asked for', () => {
    expect(toLtListParams({ page: 1, pageSize: 0, search: '' })).toEqual({});
  });
});

describe('isLtEmptyValue', () => {
  it.each([
    [null, true],
    [undefined, true],
    ['', true],
    ['  ', true],
    [Number.NaN, true],
    [new Date('x'), true],
    [0, false],
    [false, false],
    ['a', false],
  ])('%s → %s', (value, expected) => {
    expect(isLtEmptyValue(value)).toBe(expected);
  });
});
