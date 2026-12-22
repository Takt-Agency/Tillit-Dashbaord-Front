import s from './BarChart.module.css';
import { formatNumber, formatPercent } from '@/lib/format';

/**
 * Horizontal bars with their figure. `steps`: each line is a stage of the first one, and carries
 * its share of it. Otherwise the longest bar is the largest value.
 */
export default function RowChart({ data, steps }: { data: { label: string; count: number }[]; steps?: boolean }) {
  const max = steps ? data[0]?.count ?? 0 : Math.max(0, ...data.map((d) => d.count));
  return (
    <ul className={s.rows}>
      {data.map((d, i) => (
        <li key={d.label}>
          <div className={s.rowHead}>
            <span>{d.label}</span>
            <strong className="num">
              {formatNumber(d.count)}
              {steps && i > 0 && max > 0 && <small>{formatPercent(Math.round((d.count / max) * 100) / 100)}</small>}
            </strong>
          </div>
          <span className={s.track} aria-hidden="true">
            <span style={{ width: `${max ? (d.count / max) * 100 : 0}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
