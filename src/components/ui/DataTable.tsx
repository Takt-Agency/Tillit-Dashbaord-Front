import type { MouseEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import t from './table.module.css';
import Icon from './Icon';
import { cx, ErrorState, Pagination, SkeletonRows } from './Kit';
import type { Paginated, SortDir } from '@/types';

export type Column<T> = {
  key: string;
  label: string;
  /** replaces the label in the header (a checkbox) */
  head?: ReactNode;
  sortable?: boolean;
  right?: boolean;
  width?: number | string;
  cell: (row: T) => ReactNode;
};

/**
 * Every list of the dashboard. On a small screen each line becomes a small card: the first column
 * is its title, the others are listed underneath with their label.
 */
export default function DataTable<T extends { id: string }>({
  columns,
  data,
  loading,
  error,
  reload,
  rowTo,
  empty,
  unit,
  sort,
  dir,
  onSort,
  onPage,
}: {
  columns: Column<T>[];
  data: Paginated<T> | undefined;
  loading: boolean;
  error: Error | null;
  reload: () => void;
  /** where a press on the line leads */
  rowTo?: (row: T) => string;
  empty: ReactNode;
  unit: string;
  sort?: string;
  dir?: SortDir;
  onSort?: (key: string) => void;
  onPage?: (page: number) => void;
}) {
  const navigate = useNavigate();
  if (error) return <ErrorState onRetry={reload} detail={error.message} />;
  if (!data) return <SkeletonRows rows={9} />;
  if (data.items.length === 0) return <>{empty}</>;

  const open = (e: MouseEvent<HTMLTableRowElement>, row: T) => {
    // the links and buttons of the line keep their own effect; selecting text is not a press
    if (!rowTo || (e.target as HTMLElement).closest('a, button, input, label') || window.getSelection()?.toString()) return;
    navigate(rowTo(row));
  };

  return (
    <>
      <div className={t.wrap} aria-busy={loading}>
        <table className={cx(t.table, loading && t.loading)}>
          <thead>
            <tr>
              {columns.map((c) => {
                const on = sort === c.key;
                return (
                  <th key={c.key} scope="col" className={cx(c.right && t.right)} style={{ width: c.width }} aria-sort={on ? (dir === 'desc' ? 'descending' : 'ascending') : undefined}>
                    {c.head ?? (c.sortable && onSort ? (
                      <button type="button" className={cx(t.sort, on && t.sortOn)} onClick={() => onSort(c.key)}>
                        {c.label}
                        <Icon name={on ? (dir === 'desc' ? 'arrowDown' : 'arrowUp') : 'sort'} size={14} />
                      </button>
                    ) : (
                      c.label || <span className="sr-only">Actions</span>
                    ))}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.items.map((row) => (
              <tr key={row.id} className={cx(rowTo && t.row)} onClick={(e) => open(e, row)}>
                {columns.map((c) => (
                  <td key={c.key} className={cx(c.right && t.right)} data-label={c.label || undefined}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onPage && data.total > data.pageSize && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} unit={unit} onPage={onPage} />}
    </>
  );
}

/** Two lines in a cell: the main text, then a detail. */
export const Two = ({ top, sub }: { top: ReactNode; sub?: ReactNode }) => (
  <span className={t.two}>
    <span className={t.twoTop}>{top}</span>
    {sub && <span className={t.twoSub}>{sub}</span>}
  </span>
);
