import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounced } from './useAsync';
import type { SortDir } from '@/types';

/**
 * The state of a list, kept in the address: search, filters, sort and page. A filtered list can be
 * shared, bookmarked, and is still there when coming back from a detail page.
 */
export function useList() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const query = useDebounced(q);
  const sort = params.get('tri') ?? undefined;
  const dir = (params.get('ordre') === 'desc' ? 'desc' : 'asc') as SortDir;
  const page = Number(params.get('page')) || 1;

  const update = useCallback(
    (next: Record<string, string | number | null>) =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(next)) (v === null || v === '' || v === 'all' ? p.delete(k) : p.set(k, String(v)));
          if (!('page' in next)) p.delete('page');
          return p;
        },
        { replace: true },
      ),
    [setParams],
  );

  /** first press: ascending. Second: descending. Third: back to the usual order. */
  const onSort = useCallback(
    (key: string) => update(sort !== key ? { tri: key, ordre: null } : dir === 'asc' ? { ordre: 'desc' } : { tri: null, ordre: null }),
    [update, sort, dir],
  );

  // what the services need: only changes when the list has to be read again
  const list = useMemo(() => ({ q: query, sort, dir, page }), [query, sort, dir, page]);
  return { params, q, sort, dir, update, onSort, onPage: (n: number) => update({ page: n }), list };
}

/** Reads a filter from the address, and ignores a value that does not exist. */
export const pickParam = <T extends string>(params: URLSearchParams, key: string, allowed: readonly T[], fallback: T): T => {
  const v = params.get(key) as T | null;
  return v && allowed.includes(v) ? v : fallback;
};
