import { useState } from 'react';
import s from './BarChart.module.css';

export type Bar = { key: string; label: string; value: number; detail?: string };

/** The top of the axis: just above the tallest bar, and even, so that the middle line is a whole number. */
function niceMax(max: number) {
  if (max <= 10) return Math.max(2, Math.ceil(max / 2) * 2);
  const pow = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8].map((m) => m * pow).find((v) => v >= max) ?? 10 * pow;
}

/**
 * One series over time, in vertical bars on thin grid lines. The latest bar carries its value;
 * the others show theirs on hover. A hidden table gives the same figures to screen readers.
 */
export default function BarChart({ data, format = String, caption, height = 230 }: { data: Bar[]; format?: (v: number) => string; caption: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(...data.map((d) => d.value)));
  const last = data.length - 1;

  return (
    <figure className={s.chart}>
      <div className={s.plot} style={{ height }} aria-hidden="true">
        {[0, top / 2, top].map((t) => (
          <span key={t} className={s.line} style={{ bottom: `${(t / top) * 100}%` }}>
            <em>{format(t)}</em>
          </span>
        ))}
        <div className={s.bars} onMouseLeave={() => setHover(null)}>
          {data.map((d, i) => {
            const h = Math.max((d.value / top) * 100, d.value > 0 ? 1.5 : 0);
            return (
              <div key={d.key} className={`${s.col} ${i === (hover ?? last) ? s.colOn : ''}`} onMouseEnter={() => setHover(i)}>
                <span className={s.bar} style={{ height: `${h}%` }} />
                {hover === null && i === last && (
                  <strong className={s.value} style={{ bottom: `calc(${h}% + 4px)` }}>
                    {format(d.value)}
                  </strong>
                )}
                {hover === i && (
                  <span className={`${s.tip} ${i < 2 ? s.tipStart : i > last - 2 ? s.tipEnd : ''}`} style={{ bottom: `calc(${h}% + 8px)` }}>
                    <strong>{format(d.value)}</strong>
                    <small>{d.detail ?? d.label}</small>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className={s.labels} aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key} className={i === (hover ?? last) ? s.labelOn : ''}>
            {d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.detail ?? d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
