import { storeSites, UA, type Authority, type Site, type SourceResult } from "./common";

/**
 * Atlantic Canada (NS, PE, NL). Checked December 2026:
 *
 * - Nova Scotia: Nova Scotia Health's "Emergency Department Wait Times" page
 *   (nshealth.ca) embeds an Angular app on edwaittimes-app.nshealth.ca (a
 *   provincial-government IP that does not accept connections from outside
 *   Canada). The app itself only reads a public JSON file on an Azure CDN,
 *   which answers anyone with a plain GET:
 *   https://nsedwaittimes.azureedge.net/ed_wait_times_data.json
 *   It holds hourly PREDICTIONS (lower / central / upper, in hours) for the
 *   next 12 hours, for patients triaged CTAS 3–5, of the wait to see a doctor
 *   or nurse. NS Health shows the lower–upper range for the next hour (no
 *   prediction is made for the current hour) and says about 70% of patients
 *   are seen before the upper figure. Stored with metric
 *   predicted_wait_range_less_urgent, the range as the band and the upper
 *   bound as wait_minutes (for ordering only), like New Brunswick.
 * - Prince Edward Island: princeedwardisland.ca (including the Health PEI ED
 *   wait pages and the wdf.princeedwardisland.ca API) is behind a bot-manager
 *   human-verification challenge. Not scraped.
 * - Newfoundland and Labrador: NL Health Services publishes no live ED wait.
 *   An ArcGIS "Facility Wait-Time" service exists (NLHS_Facility_Status) but
 *   its own description says it holds SAMPLE data from an abandoned 2024
 *   prototype, so it is not used.
 */

const NSH: Authority = { slug: "nova-scotia-health", name: "Nova Scotia Health", url: "https://www.nshealth.ca/" };
const NS_DATA = "https://nsedwaittimes.azureedge.net/ed_wait_times_data.json";
const NS_PAGE = "https://www.nshealth.ca/emergency-care/emergency-department-wait-times";

/** The file is regenerated hourly; anything older than this is treated as stale. */
const NS_MAX_AGE_HOURS = 3;

interface NsPrediction {
  site_code: string;
  /** Atlantic local time, "2026/12/20 06:00:00" */
  predictionTime: string;
  predictionHour: number;
  predictedWaitTime: number; // hours
  predictedWaitTimeLower: number; // hours
  predictedWaitTimeUpper: number; // hours
}

interface NsSite {
  siteCode: string;
  siteName: string;
  community: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  alwaysOpen: boolean;
  alwaysClosed?: boolean;
  isDataCompromised?: boolean;
  /** Hours of day, e.g. 7.0 and 0.0 (= midnight) */
  openingTime: number;
  closingTime: number;
  predictions: NsPrediction[];
}

/** Names that differ from the source only to line up with existing rows. */
const NS_NAME: Record<string, string> = {
  "QEII - Halifax Infirmary Site": "Halifax Infirmary (QEII Health Sciences Centre)",
};

/** "YYYY/MM/DD HH:00:00" in Atlantic time for the given instant. */
function atlanticHourKey(ms: number): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Halifax",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value])
  );
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:00:00`;
}

/** Same rule as the NS Health app (Qn.checkSiteOpen). */
function nsOpenAt(hour: number, s: NsSite): boolean {
  if (s.alwaysClosed) return false;
  if (s.alwaysOpen) return true;
  const o = s.openingTime;
  const c = s.closingTime;
  return !((hour >= c && hour < o) || (o < c && (hour >= c || hour < o)));
}

function clock(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.floor(60 * (h - hh));
  return `${hh}:${String(mm).padStart(2, "0")}`;
}

function hoursText(s: NsSite): string | null {
  if (s.alwaysOpen) return "24 hours";
  if (s.alwaysClosed) return "Temporarily closed";
  const fmt = (h: number) => {
    if (h === 0 || h === 24) return "midnight";
    const hh = Math.floor(h);
    const mm = String(Math.round(60 * (h - hh))).padStart(2, "0");
    return `${hh % 12 === 0 ? 12 : hh % 12}:${mm}${hh < 12 ? "am" : "pm"}`;
  };
  return `${fmt(s.openingTime)} – ${fmt(s.closingTime)}`;
}

/** "1840 Bell Road, Halifax, B3H 2Z5" → street + postal code */
function splitAddress(a: string | null): { address: string | null; postalCode: string | null } {
  if (!a) return { address: null, postalCode: null };
  const m = a.match(/,\s*([A-Z]\d[A-Z]\s?\d[A-Z]\d)\s*$/i);
  const postalCode = m ? m[1].toUpperCase().replace(/^(\w{3})(\w{3})$/, "$1 $2") : null;
  const parts = a.replace(/,\s*[A-Z]\d[A-Z]\s?\d[A-Z]\d\s*$/i, "").split(",").map((p) => p.trim());
  return { address: parts[0] || null, postalCode };
}

async function novaScotia(): Promise<Site[]> {
  const res = await fetch(NS_DATA, {
    headers: { "User-Agent": UA, Accept: "application/json,*/*;q=0.8" },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${NS_DATA}`);
  const lastMod = res.headers.get("last-modified");
  const published = lastMod ? new Date(lastMod) : null;
  const fileFresh =
    !published || Number.isNaN(published.getTime()) || Date.now() - published.getTime() < NS_MAX_AGE_HOURS * 3600_000;
  const data = JSON.parse(await res.text()) as NsSite[];
  if (!Array.isArray(data) || data.length === 0) throw new Error("NS feed: empty or not an array");

  // NS Health shows the prediction for the next whole hour (no prediction for the current hour).
  const nextMs = Date.now() + 3600_000;
  const targetKey = atlanticHourKey(nextMs);
  const targetHour = parseInt(targetKey.slice(11, 13), 10);

  return data.map((s) => {
    const name = NS_NAME[s.siteName.trim()] ?? s.siteName.trim();
    const p = s.predictions?.find((x) => x.predictionTime === targetKey);
    const ok =
      fileFresh &&
      !s.isDataCompromised &&
      nsOpenAt(targetHour, s) &&
      !!p &&
      Number.isFinite(p.predictedWaitTimeLower) &&
      Number.isFinite(p.predictedWaitTimeUpper) &&
      p.predictedWaitTimeUpper >= p.predictedWaitTimeLower;
    const { address, postalCode } = splitAddress(s.address);
    return {
      name,
      type: "ED" as const,
      city: s.community?.trim() || null,
      province: "NS",
      authority: NSH,
      metric: "predicted_wait_range_less_urgent",
      sourceUrl: NS_PAGE,
      website: "https://www.nshealth.ca/",
      address,
      postalCode,
      lat: typeof s.latitude === "number" ? s.latitude : null,
      lng: typeof s.longitude === "number" ? s.longitude : null,
      openingHours: hoursText(s),
      reading: {
        waitMinutes: ok ? Math.round(p!.predictedWaitTimeUpper * 60) : null,
        waitBand: ok ? `${clock(p!.predictedWaitTimeLower)}–${clock(p!.predictedWaitTimeUpper)} hrs` : null,
        sourceTimestamp: published && !Number.isNaN(published.getTime()) ? published.toISOString() : null,
      },
    };
  });
}

export async function scrapeAtlantic(): Promise<SourceResult> {
  const sites: Site[] = [];
  const errors: string[] = [];

  try {
    sites.push(...(await novaScotia()));
  } catch (err) {
    errors.push(`Nova Scotia: ${err instanceof Error ? err.message : String(err)}`);
  }

  const result = storeSites("Atlantic Canada ED waits (NS Health predictions)", sites);
  return { ...result, errors: [...errors, ...result.errors] };
}
