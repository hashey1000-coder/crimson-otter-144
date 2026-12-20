import { getDb } from "../../db";
import { slugify } from "../../utils";
import type { MetricKey } from "../../metrics";
import { provinceByCode } from "../../provinces";
import { recordReading } from "../record-reading";
import { findMatch } from "../../hospital-match";

/** The operator a department belongs to (stored in the `trusts` table). */
export interface Authority {
  slug: string;
  name: string;
  url: string;
}

/** One department as read from a source (or from the no-live seed list). */
export interface Site {
  name: string;
  /** "ED" (emergency department) or "UCC" (urgent care / urgent and primary care centre) */
  type: "ED" | "UCC";
  city: string | null;
  /** Two-letter province/territory code */
  province: string;
  authority: Authority;
  metric: MetricKey;
  sourceUrl: string | null;
  website?: string | null;
  address?: string | null;
  postalCode?: string | null;
  phone?: string | null;
  /** Coordinates only when the source itself publishes them */
  lat?: number | null;
  lng?: number | null;
  openingHours?: string | null;
  /** Live values. Omit (undefined) for seed-only rows. */
  reading?: {
    waitMinutes: number | null;
    waitBand?: string | null;
    patientsWaiting?: number | null;
    totalPatients?: number | null;
    occupancyPct?: number | null;
    sourceTimestamp?: string | null;
  };
}

export interface SourceResult {
  source: string;
  success: boolean;
  hospitalsUpdated: number;
  errors: string[];
}

export const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/** Plain GET. No cookies, no challenge solving, no retries against bot walls. */
export async function fetchText(url: string, timeoutMs = 25000): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/json;q=0.9,*/*;q=0.8" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

export async function fetchJson<T>(url: string): Promise<T> {
  return JSON.parse(await fetchText(url)) as T;
}

/** "3 hr 38 min", "3 hours 45 minutes", "01 h 12", "15 hrs", "8.75 hrs", "45 min" → minutes */
export function parseDuration(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = text.replace(/ /g, " ").toLowerCase().trim();
  const hm = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b\.?\s*(?:and\s*)?(\d+)?\s*(?:m|min|mins|minute|minutes)?/);
  if (hm) {
    const h = parseFloat(hm[1]);
    const m = hm[2] ? parseInt(hm[2], 10) : 0;
    return Math.round(h * 60 + m);
  }
  const m = t.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
  if (m) return parseInt(m[1], 10);
  return null;
}

function ensureAuthority(a: Authority, provinceName: string): string {
  const db = getDb();
  const id = `t-${a.slug}`;
  db.prepare(
    `INSERT INTO trusts (id, name, slug, source_url, country) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, source_url = excluded.source_url, updated_at = datetime('now')`
  ).run(id, a.name, a.slug, a.url, provinceName);
  return id;
}

/**
 * Insert or refresh a department row. Slugs are the slugified name; if that
 * slug already belongs to a department in another city (e.g. St. Paul's
 * Hospital in Vancouver and Saskatoon), the city is appended.
 */
export function upsertSite(site: Site): string {
  const db = getDb();
  const prov = provinceByCode(site.province);
  if (!prov) throw new Error(`Unknown province ${site.province}`);
  const trustId = ensureAuthority(site.authority, prov.name);

  let slug = slugify(site.name);
  const existing = db.prepare("SELECT id, city, region FROM hospitals WHERE slug = ?").get(slug) as
    | { id: string; city: string | null; region: string | null }
    | undefined;
  let id: string | null = null;
  if (existing && existing.region === prov.name && (existing.city ?? "") === (site.city ?? "")) {
    id = existing.id;
  } else {
    // Same department under another source's spelling? Only merge across
    // sources (live <-> directory), never two live departments together.
    const rows = db
      .prepare("SELECT id, slug, name, city, type, lat, lng, metric FROM hospitals WHERE region = ?")
      .all(prov.name) as { id: string; slug: string; name: string; city: string | null; type: string; lat: number | null; lng: number | null; metric: string }[];
    const pool = site.metric === "none" ? rows : rows.filter((r) => r.metric === "none" || r.metric === site.metric);
    const hit = findMatch({ name: site.name, city: site.city, type: site.type, lat: site.lat, lng: site.lng }, pool);
    if (hit && (site.metric === "none" || hit.metric === "none" || hit.slug === slug)) {
      id = hit.id;
      slug = hit.slug;
    } else if (existing) {
      slug = slugify(`${site.name} ${site.city ?? prov.code}`);
    }
  }
  id ??= `h-${slug}`;
  db.prepare(
    `INSERT INTO hospitals (id, name, slug, type, address, city, postcode, phone, website, lat, lng, region, country, opening_hours, metric, source_url, trust_id)
     VALUES (@id, @name, @slug, @type, @address, @city, @postcode, @phone, @website, @lat, @lng, @region, 'Canada', @hours, @metric, @sourceUrl, @trustId)
     ON CONFLICT(id) DO UPDATE SET
       name = CASE WHEN excluded.metric != 'none' OR hospitals.metric = 'none' THEN excluded.name ELSE hospitals.name END,
       type = CASE WHEN excluded.metric != 'none' OR hospitals.metric = 'none' THEN excluded.type ELSE hospitals.type END,
       address = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.address, hospitals.address) ELSE COALESCE(hospitals.address, excluded.address) END,
       city = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.city, hospitals.city) ELSE COALESCE(hospitals.city, excluded.city) END,
       postcode = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.postcode, hospitals.postcode) ELSE COALESCE(hospitals.postcode, excluded.postcode) END,
       phone = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.phone, hospitals.phone) ELSE COALESCE(hospitals.phone, excluded.phone) END,
       website = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.website, hospitals.website) ELSE COALESCE(hospitals.website, excluded.website) END,
       lat = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.lat, hospitals.lat) ELSE COALESCE(hospitals.lat, excluded.lat) END,
       lng = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.lng, hospitals.lng) ELSE COALESCE(hospitals.lng, excluded.lng) END,
       opening_hours = CASE WHEN excluded.metric != 'none' THEN COALESCE(excluded.opening_hours, hospitals.opening_hours) ELSE COALESCE(hospitals.opening_hours, excluded.opening_hours) END,
       metric = CASE WHEN excluded.metric != 'none' THEN excluded.metric ELSE hospitals.metric END,
       source_url = COALESCE(excluded.source_url, hospitals.source_url),
       trust_id = CASE WHEN excluded.metric != 'none' THEN excluded.trust_id ELSE hospitals.trust_id END,
       updated_at = datetime('now')`
  ).run({
    id,
    name: site.name,
    slug,
    type: site.type,
    address: site.address ?? null,
    city: site.city,
    postcode: site.postalCode ?? null,
    phone: site.phone ?? null,
    website: site.website ?? null,
    lat: site.lat ?? null,
    lng: site.lng ?? null,
    region: prov.name,
    hours: site.openingHours ?? null,
    metric: site.metric,
    sourceUrl: site.sourceUrl,
    trustId,
  });
  return id;
}

/** Upsert every site and record its reading; returns a SourceResult. */
export function storeSites(source: string, sites: Site[]): SourceResult {
  const errors: string[] = [];
  let updated = 0;
  for (const s of sites) {
    try {
      const id = upsertSite(s);
      if (s.reading) {
        const r = recordReading({ hospitalId: id, ...s.reading });
        if (r.inserted) {
          if (s.reading.waitMinutes !== null) updated++;
        } else errors.push(`${s.name}: ${r.reason}`);
      }
    } catch (err) {
      errors.push(`${s.name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { source, success: sites.length > 0, hospitalsUpdated: updated, errors };
}

export function titleCaseFr(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s\-'’(])(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase())
    .replace(/\b(De|Du|Des|La|Le|Les|Et|D'|L'|En|Sur|Au|Aux)\b/g, (w) => w.toLowerCase());
}
