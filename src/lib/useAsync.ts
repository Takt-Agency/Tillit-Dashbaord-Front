import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

type State<T> = { data: T | undefined; loading: boolean; error: Error | null };

/**
 * Runs an API call and follows it: data, loading and error. Runs again when `deps` change
 * and on `reload()`. A slower answer to an older call never overwrites a newer one.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<State<T>>({ data: undefined, loading: true, error: null });
  const call = useRef(0);

  const run = useCallback(() => {
    const id = ++call.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => id === call.current && setState({ data, loading: false, error: null }),
      (error: Error) => id === call.current && setState((s) => ({ ...s, loading: false, error })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(run, [run]);
  return { ...state, reload: run };
}

/** A value that follows `value` once it has stopped changing for `ms` (search fields). */
export function useDebounced<T>(value: T, ms = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

/** Sets the browser tab title: "<page> · Dashboard tillit". */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Dashboard tillit`;
  }, [title]);
}
