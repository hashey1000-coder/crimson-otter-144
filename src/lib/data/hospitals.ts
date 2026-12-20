import { getDb } from "../db";
import { getTypicalWait } from "../typical-waits";
import { localParts } from "../utils";
import { PROVINCES, tzForRegion } from "../provinces";
import { RANGE_METRICS } from "../metrics";

export interface Hospital {
  id: string;
  name: string;
  slug: string;
  type: string;
  address: string | null;
  city: string | null;
  postcode: string | null;
  phone: string | null;
  website: string | null;
  lat: number | null;
  lng: number | null;
  region: string | null;
  country: string;
  opening_hours: string | null;
  image_url: string | null;
  aliases: string | null;
  about_text: string | null;
  departments: string | null;
  trust_id: string;
  /** What the published number measures; see src/lib/metrics.ts */
  metric: string;
  source_url: string | null;
  trust_name?: string;
  trust_source_url?: string;
}

export interface HospitalWithWait extends Hospital {
  wait_minutes: number | null;
  /** Source's band wording when it doesn't publish an exact figure */
  wait_band: string | null;
  patients_waiting: number | null;
  total_patients: number | null;
  occupancy_pct: number | null;
  source_timestamp: string | null;
  scraped_at: string | null;
  freshness: string;
  avg_wait: number | null;
  // Official-statistics fallback (from src/lib/typical-waits.ts), shown only
  // when there is no live wait_minutes.
  typical_wait_minutes: number | null;
  typical_pct_within_4h: number | null;
  typical_period: string | null;
  typical_source: string | null;
}

/** Attach the official-statistics typical wait (if any) by slug. */
function withTypical<T extends { slug: string }>(h: T): T & {
  typical_wait_minutes: number | null;
  typical_pct_within_4h: number | null;
  typical_period: string | null;
  typical_source: string | null;
} {
  const t = getTypicalWait(h.slug);
  return {
    ...h,
    typical_wait_minutes: t?.typicalWaitMinutes ?? null,
    typical_pct_within_4h: t?.pctWithin4h ?? null,
    typical_period: t?.period ?? null,
    typical_source: t?.source ?? null,
  };
}

export interface WaitReading {
  id: string;
  hospital_id: string;
  wait_minutes: number | null;
  wait_band?: string | null;
  patients_waiting: number | null;
  total_patients: number | null;
  occupancy_pct?: number | null;
  source_timestamp: string | null;
  scraped_at: string;
  freshness: string;
}

export function getAllHospitalsWithWaits(): HospitalWithWait[] {
  const db = getDb();
  const rowsAll = db
    .prepare(
      `SELECT h.*, t.name as trust_name, t.source_url as trust_source_url,
              r.wait_minutes, r.wait_band, r.patients_waiting, r.total_patients, r.occupancy_pct, r.source_timestamp, r.freshness, r.scraped_at,
              a.avg_wait
       FROM hospitals h
       JOIN trusts t ON h.trust_id = t.id
       LEFT JOIN (
         SELECT wr.*
         FROM wait_readings wr
         INNER JOIN (
           SELECT hospital_id, MAX(scraped_at) as max_time
           FROM wait_readings
           WHERE scraped_at > datetime('now', '-2 hours')
           GROUP BY hospital_id
         ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
       ) r ON h.id = r.hospital_id
       LEFT JOIN (
         SELECT hospital_id, ROUND(AVG(wait_minutes)) as avg_wait
         FROM wait_readings
         WHERE wait_minutes IS NOT NULL AND wait_minutes > 0
         GROUP BY hospital_id
       ) a ON h.id = a.hospital_id
       ORDER BY h.name`
    )
    .all() as HospitalWithWait[];
  return rowsAll.map(withTypical);
}

export function getHospitalBySlug(slug: string): HospitalWithWait | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT h.*, t.name as trust_name, t.source_url as trust_source_url,
              r.wait_minutes, r.wait_band, r.patients_waiting, r.total_patients, r.occupancy_pct, r.source_timestamp, r.freshness, r.scraped_at,
              a.avg_wait
       FROM hospitals h
       JOIN trusts t ON h.trust_id = t.id
       LEFT JOIN (
         SELECT wr.*
         FROM wait_readings wr
         INNER JOIN (
           SELECT hospital_id, MAX(scraped_at) as max_time
           FROM wait_readings
           WHERE scraped_at > datetime('now', '-2 hours')
           GROUP BY hospital_id
         ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
       ) r ON h.id = r.hospital_id
       LEFT JOIN (
         SELECT hospital_id, ROUND(AVG(wait_minutes)) as avg_wait
         FROM wait_readings
         WHERE wait_minutes IS NOT NULL AND wait_minutes > 0
         GROUP BY hospital_id
       ) a ON h.id = a.hospital_id
       WHERE h.slug = ?`
    )
    .get(slug) as HospitalWithWait | undefined;
  return row ? withTypical(row) : null;
}

export function getHospitalReadings(
  hospitalId: string,
  hours: number = 24
): WaitReading[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM wait_readings
       WHERE hospital_id = ?
         AND scraped_at >= datetime('now', ?)
       ORDER BY scraped_at DESC`
    )
    .all(hospitalId, `-${hours} hours`) as WaitReading[];
}

export function getHospitalsByRegion(region: string): HospitalWithWait[] {
  const db = getDb();
  const rowsRegion = db
    .prepare(
      `SELECT h.*, t.name as trust_name, t.source_url as trust_source_url,
              r.wait_minutes, r.wait_band, r.patients_waiting, r.total_patients, r.occupancy_pct, r.source_timestamp, r.freshness, r.scraped_at,
              a.avg_wait
       FROM hospitals h
       JOIN trusts t ON h.trust_id = t.id
       LEFT JOIN (
         SELECT wr.*
         FROM wait_readings wr
         INNER JOIN (
           SELECT hospital_id, MAX(scraped_at) as max_time
           FROM wait_readings
           WHERE scraped_at > datetime('now', '-2 hours')
           GROUP BY hospital_id
         ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
       ) r ON h.id = r.hospital_id
       LEFT JOIN (
         SELECT hospital_id, ROUND(AVG(wait_minutes)) as avg_wait
         FROM wait_readings
         WHERE wait_minutes IS NOT NULL AND wait_minutes > 0
         GROUP BY hospital_id
       ) a ON h.id = a.hospital_id
       WHERE h.region = ?
       ORDER BY r.wait_minutes ASC`
    )
    .all(region) as HospitalWithWait[];
  return rowsRegion.map(withTypical);
}

export function getLongestWaits(limit: number = 3): HospitalWithWait[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT h.*, t.name as trust_name, t.source_url as trust_source_url,
              r.wait_minutes, r.wait_band, r.patients_waiting, r.total_patients, r.occupancy_pct, r.source_timestamp, r.freshness, r.scraped_at
       FROM hospitals h
       JOIN trusts t ON h.trust_id = t.id
       INNER JOIN (
         SELECT wr.*
         FROM wait_readings wr
         INNER JOIN (
           SELECT hospital_id, MAX(scraped_at) as max_time
           FROM wait_readings
           WHERE scraped_at > datetime('now', '-2 hours')
           GROUP BY hospital_id
         ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
       ) r ON h.id = r.hospital_id
       WHERE r.wait_minutes IS NOT NULL
       ORDER BY r.wait_minutes DESC
       LIMIT ?`
    )
    .all(limit) as HospitalWithWait[];
}

// Rankings are for the general public: leave out children-only EDs, which
// could otherwise be shown to an adult as the "quickest ER".
const GENERAL_DEPARTMENTS_ONLY = `AND h.name NOT LIKE '%Children%' AND h.name NOT LIKE '%Sick Children%' AND h.name NOT LIKE '%Janeway%' AND h.name NOT LIKE '%Sainte-Justine%' AND h.name NOT LIKE '%enfants%'`;

export function getShortestWaits(limit: number = 3): HospitalWithWait[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT h.*, t.name as trust_name, t.source_url as trust_source_url,
              r.wait_minutes, r.wait_band, r.patients_waiting, r.total_patients, r.occupancy_pct, r.source_timestamp, r.freshness, r.scraped_at
       FROM hospitals h
       JOIN trusts t ON h.trust_id = t.id
       INNER JOIN (
         SELECT wr.*
         FROM wait_readings wr
         INNER JOIN (
           SELECT hospital_id, MAX(scraped_at) as max_time
           FROM wait_readings
           WHERE scraped_at > datetime('now', '-2 hours')
           GROUP BY hospital_id
         ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
       ) r ON h.id = r.hospital_id
       WHERE r.wait_minutes IS NOT NULL AND r.wait_minutes > 0
         ${GENERAL_DEPARTMENTS_ONLY}
       ORDER BY r.wait_minutes ASC
       LIMIT ?`
    )
    .all(limit) as HospitalWithWait[];
}

export interface NationalStats {
  totalTracked: number;
  reporting: number;
  avgWait: number;
  medianWait: number;
  shortestWait: { minutes: number; band: string | null; name: string; slug: string };
  longestWait: { minutes: number; band: string | null; name: string; slug: string };
  under30: number;
  between30and60: number;
  over60: number;
  totalPatientsWaiting: number;
  hospitalsReportingPatients: number;
}

export function getNationalStats(): NationalStats {
  const db = getDb();
  const hospitals = db.prepare(
    `SELECT h.name, h.slug, r.wait_minutes, r.wait_band, r.patients_waiting
     FROM hospitals h
     INNER JOIN (
       SELECT wr.*
       FROM wait_readings wr
       INNER JOIN (
         SELECT hospital_id, MAX(scraped_at) as max_time
         FROM wait_readings
         WHERE scraped_at > datetime('now', '-2 hours')
         GROUP BY hospital_id
       ) latest ON wr.hospital_id = latest.hospital_id AND wr.scraped_at = latest.max_time
     ) r ON h.id = r.hospital_id
     WHERE r.wait_minutes IS NOT NULL AND r.wait_minutes > 0
       ${GENERAL_DEPARTMENTS_ONLY}
     ORDER BY r.wait_minutes ASC`
  ).all() as { name: string; slug: string; wait_minutes: number; wait_band: string | null; patients_waiting: number | null }[];

  const totalTracked = db.prepare("SELECT COUNT(*) as c FROM hospitals").get() as { c: number };
  const waits = hospitals.map(h => h.wait_minutes);
  const avg = waits.length > 0 ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : 0;
  const median = waits.length > 0 ? waits[Math.floor(waits.length / 2)] : 0;
  const patientsWaiting = hospitals.reduce((sum, h) => sum + (h.patients_waiting || 0), 0);
  const hospitalsWithPatients = hospitals.filter(h => h.patients_waiting !== null && h.patients_waiting > 0).length;

  return {
    totalTracked: totalTracked.c,
    reporting: hospitals.length,
    avgWait: avg,
    medianWait: median,
    shortestWait: hospitals.length > 0
      ? { minutes: hospitals[0].wait_minutes, band: hospitals[0].wait_band, name: hospitals[0].name, slug: hospitals[0].slug }
      : { minutes: 0, band: null, name: "—", slug: "" },
    longestWait: hospitals.length > 0
      ? { minutes: hospitals[hospitals.length - 1].wait_minutes, band: hospitals[hospitals.length - 1].wait_band, name: hospitals[hospitals.length - 1].name, slug: hospitals[hospitals.length - 1].slug }
      : { minutes: 0, band: null, name: "—", slug: "" },
    under30: waits.filter(w => w < 30).length,
    between30and60: waits.filter(w => w >= 30 && w <= 60).length,
    over60: waits.filter(w => w > 60).length,
    totalPatientsWaiting: patientsWaiting,
    hospitalsReportingPatients: hospitalsWithPatients,
  };
}

/**
 * NOTE: getNationalStats averages and ranks across ALL live departments, which
 * mixes metrics (Quebec's non-priority estimate, BC's 90th percentile, etc.).
 * Only its counts (totalTracked, reporting) should be shown publicly. Use
 * getMetricGroups() for any comparison of figures.
 */
export function getMetricGroups(hospitals: HospitalWithWait[]): { metric: string; hospitals: HospitalWithWait[] }[] {
  const groups = new Map<string, HospitalWithWait[]>();
  for (const h of hospitals) {
    if (h.wait_minutes === null) continue;
    const list = groups.get(h.metric) ?? [];
    list.push(h);
    groups.set(h.metric, list);
  }
  return [...groups.entries()]
    .map(([metric, list]) => ({ metric, hospitals: list.sort((a, b) => (a.wait_minutes ?? 0) - (b.wait_minutes ?? 0)) }))
    .sort((a, b) => b.hospitals.length - a.hospitals.length);
}

export function getRegions(): { region: string; country: string; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT region, country, COUNT(*) as count
       FROM hospitals
       WHERE region IS NOT NULL
       GROUP BY region
       ORDER BY region`
    )
    .all() as { region: string; country: string; count: number }[];
}

export interface WaitPatterns {
  /** Average figure by local hour (null where too few readings). */
  byHour: (number | null)[];
  /** Average figure by weekday, Monday first. */
  byDay: (number | null)[];
  readingCount: number;
  daysCovered: number;
  todayMax: number | null;
  todayMin: number | null;
}

/**
 * Hour-of-day and day-of-week averages from a department's own stored
 * readings, in its local time. Null until there is enough history to say
 * anything (at least 12 hours of the day with 3+ readings each).
 */
export function getHospitalWaitPatterns(hospitalId: string, tz: string, days = 28, minPerBucket = 3): WaitPatterns | null {
  const rows = getDb()
    .prepare(
      `SELECT wait_minutes, scraped_at FROM wait_readings
       WHERE hospital_id = ? AND wait_minutes IS NOT NULL AND scraped_at >= datetime('now', ?)`
    )
    .all(hospitalId, `-${days} days`) as { wait_minutes: number; scraped_at: string }[];
  if (rows.length < 24) return null;
  const hourSum = Array(24).fill(0), hourN = Array(24).fill(0);
  const daySum = Array(7).fill(0), dayN = Array(7).fill(0);
  const dates = new Set<string>();
  const today = localParts(new Date().toISOString(), tz).date;
  let todayMax: number | null = null, todayMin: number | null = null;
  for (const r of rows) {
    const p = localParts(r.scraped_at, tz);
    dates.add(p.date);
    hourSum[p.hour] += r.wait_minutes; hourN[p.hour]++;
    daySum[p.dow] += r.wait_minutes; dayN[p.dow]++;
    if (p.date === today) {
      todayMax = todayMax === null ? r.wait_minutes : Math.max(todayMax, r.wait_minutes);
      todayMin = todayMin === null ? r.wait_minutes : Math.min(todayMin, r.wait_minutes);
    }
  }
  const mean = (sum: number[], n: number[]) => sum.map((v, i) => (n[i] >= minPerBucket ? Math.round(v / n[i]) : null));
  const byHour = mean(hourSum, hourN);
  if (byHour.filter((v) => v !== null).length < 12) return null;
  // Weekday averages only once most days of the week have been seen twice.
  const byDay = dates.size >= 10 ? mean(daySum, dayN) : Array(7).fill(null);
  return { byHour, byDay, readingCount: rows.length, daysCovered: dates.size, todayMax, todayMin };
}

export interface BusynessPattern {
  /** Index by local hour: 100 = each department's own average. */
  byHour: (number | null)[];
  readingCount: number;
  departments: number;
  daysCovered: number;
}

/**
 * How busy departments are by local hour of day, relative to each one's own
 * average, so different measures can be combined without comparing them
 * directly. Null until there is enough history.
 */
export function getBusynessByHour(
  days = 28,
  opts: { ids?: Set<string>; minDepartments?: number; minPerHour?: number } = {}
): BusynessPattern | null {
  const { ids, minDepartments = 10, minPerHour = 20 } = opts;
  const rows = getDb()
    .prepare(
      `SELECT r.hospital_id, r.wait_minutes, r.scraped_at, h.region, h.metric
       FROM wait_readings r JOIN hospitals h ON h.id = r.hospital_id
       WHERE r.wait_minutes IS NOT NULL AND r.wait_minutes > 0 AND r.scraped_at >= datetime('now', ?)`
    )
    .all(`-${days} days`) as { hospital_id: string; wait_minutes: number; scraped_at: string; region: string | null; metric: string }[];
  const byHosp = new Map<string, typeof rows>();
  for (const r of rows) {
    if (RANGE_METRICS.has(r.metric)) continue;
    if (ids && !ids.has(r.hospital_id)) continue;
    const list = byHosp.get(r.hospital_id) ?? [];
    list.push(r);
    byHosp.set(r.hospital_id, list);
  }
  const sum = Array(24).fill(0), n = Array(24).fill(0);
  const dates = new Set<string>();
  let used = 0, count = 0;
  for (const list of byHosp.values()) {
    if (list.length < 24) continue;
    const avg = list.reduce((a, r) => a + r.wait_minutes, 0) / list.length;
    if (avg <= 0) continue;
    used++;
    const tz = tzForRegion(list[0].region);
    for (const r of list) {
      const p = localParts(r.scraped_at, tz);
      dates.add(p.date);
      sum[p.hour] += r.wait_minutes / avg;
      n[p.hour]++;
      count++;
    }
  }
  if (used < minDepartments) return null;
  const byHour = sum.map((v, i) => (n[i] >= minPerHour ? Math.round((v / n[i]) * 100) : null));
  if (byHour.filter((v) => v !== null).length < 18) return null;
  return { byHour, readingCount: count, departments: used, daysCovered: dates.size };
}

/** Provinces in display order with listed / live counts. */
export function provinceCoverage(all: HospitalWithWait[]) {
  return PROVINCES.map((p) => {
    const list = all.filter((h) => h.region === p.name);
    return { province: p, listed: list.length, live: list.filter((h) => h.wait_minutes !== null).length };
  });
}
