export type SortDirection = 'asc' | 'desc';

export interface SortState {
  column: string;
  direction: SortDirection;
}

export function toggleSortState(current: SortState, column: string): SortState {
  if (current.column === column) {
    return {
      column,
      direction: current.direction === 'asc' ? 'desc' : 'asc',
    };
  }
  return { column, direction: 'asc' };
}

export function sortAndFilterRows<T extends object>(
  rows: readonly T[],
  filterText: string,
  sort: SortState,
  customValueGetter?: (row: T, column: string) => unknown
): T[] {
  const q = filterText.trim().toLowerCase();
  const filtered = q
    ? rows.filter((row) =>
        Object.values(row as Record<string, unknown>).some((v) => {
          if (v === null || v === undefined) return false;
          if (typeof v === 'object') {
            return JSON.stringify(v).toLowerCase().includes(q);
          }
          return String(v).toLowerCase().includes(q);
        })
      )
    : [...rows];

  if (!sort.column) return filtered;

  return [...filtered].sort((a, b) => {
    const av = customValueGetter
      ? customValueGetter(a, sort.column)
      : (a as Record<string, unknown>)[sort.column];
    const bv = customValueGetter
      ? customValueGetter(b, sort.column)
      : (b as Record<string, unknown>)[sort.column];

    if (typeof av === 'number' && typeof bv === 'number') {
      return sort.direction === 'asc' ? av - bv : bv - av;
    }

    const cmp = String(av ?? '').localeCompare(String(bv ?? ''), 'es', {
      numeric: true,
      sensitivity: 'base',
    });
    return sort.direction === 'asc' ? cmp : -cmp;
  });
}

export function sortIndicator(sort: SortState, column: string): string {
  if (sort.column !== column) return '↕';
  return sort.direction === 'asc' ? '↑' : '↓';
}
