import { getDb } from "../db";
import { generateId } from "../utils";

// Absolute plausibility ceiling for a published wait, in minutes. Canadian
// emergency departments do publish waits well beyond 12 hours (Winnipeg posted
// 15 hours during development), so the ceiling is a full day. Anything above
// it is treated as a feed glitch rather than stored. Deliberately absolute,
// not a relative "sudden jump" guard, so a genuine crisis step is not frozen.
export const PLAUSIBLE_MAX_MINUTES = 24 * 60;
const MAX_PLAUSIBLE_PATIENTS = 2000;

export interface ReadingInput {
  hospitalId: string;
  waitMinutes: number | null;
  waitBand?: string | null;
  patientsWaiting?: number | null;
  totalPatients?: number | null;
  /** Stretcher occupancy, percent (Quebec) */
  occupancyPct?: number | null;
  /** Source's own "as of" time, ISO, if it publishes one */
  sourceTimestamp?: string | null;
}

export interface ReadingResult {
  inserted: boolean;
  /** Set when the reading was rejected as implausible. */
  reason?: string;
}

// Drop negative or absurd patient counts to null rather than storing nonsense.
function sanitizeCount(
  v: number | null | undefined,
  max: number
): number | null {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  if (v < 0 || v > max) return null;
  return Math.round(v);
}

/**
 * Validate and record one wait reading. A clearly-impossible wait (negative, or
 * above the plausibility ceiling) is rejected and returned with a reason so the
 * scraper can log it; everything else is stored, with patient counts sanitized.
 * Centralising this keeps every provincial scraper on the same guard.
 */
export function recordReading(input: ReadingInput): ReadingResult {
  const wait = input.waitMinutes;

  if (wait !== null) {
    if (!Number.isFinite(wait) || wait < 0) {
      return { inserted: false, reason: `invalid wait: ${wait}` };
    }
    if (wait > PLAUSIBLE_MAX_MINUTES) {
      return {
        inserted: false,
        reason: `implausible wait ${Math.round(wait)} min (> ${PLAUSIBLE_MAX_MINUTES})`,
      };
    }
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO wait_readings (id, hospital_id, wait_minutes, wait_band, patients_waiting, total_patients, occupancy_pct, source_timestamp, freshness)
     VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')), 'live')`
  ).run(
    generateId(),
    input.hospitalId,
    wait === null ? null : Math.round(wait),
    wait === null ? null : (input.waitBand ?? null),
    sanitizeCount(input.patientsWaiting, MAX_PLAUSIBLE_PATIENTS),
    sanitizeCount(input.totalPatients, MAX_PLAUSIBLE_PATIENTS),
    sanitizeCount(input.occupancyPct, 1000),
    input.sourceTimestamp ?? null
  );

  return { inserted: true };
}
