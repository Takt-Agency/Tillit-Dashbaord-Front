import { formatNumber } from './format';

/** "+12" or "-3" against the previous period. */
export const trendOf = (now: number, before: number) => {
  const delta = now - before;
  return { delta, text: delta === 0 ? 'stable' : `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))}` };
};
/** the same for a rate: the gap is in points, not in percent of a percent */
export const pointsOf = (now: number, before: number) => {
  const delta = Math.round((now - before) * 100);
  return { delta, text: delta === 0 ? 'stable' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} pts` };
};
export const wholePercent = (ratio: number) => `${Math.round(ratio * 100)} %`;
