// Official-statistics "typical wait" fallback, shown only where no live feed
// exists. Canada has no national, hospital-level monthly ER statistic that we
// can attach to each department without modelling, so this map is empty for
// now. Do not fill it with estimates: every figure must come from a named
// publication (e.g. Ontario Health's monthly time-in-ED reporting).

export interface TypicalWait {
  /** Typical time in minutes */
  typicalWaitMinutes: number;
  /** Share of patients within a benchmark, if the publisher reports one */
  pctWithin4h: number;
  /** Human-readable source period */
  period: string;
  /** Publishing body */
  source: string;
}

export const TYPICAL_WAITS: Record<string, TypicalWait> = {};

export function getTypicalWait(slug: string): TypicalWait | null {
  return TYPICAL_WAITS[slug] ?? null;
}
