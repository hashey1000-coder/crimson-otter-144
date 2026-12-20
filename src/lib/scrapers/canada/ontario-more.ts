import * as cheerio from "cheerio";
import { fetchJson, fetchText, parseDuration, storeSites, type Authority, type Site, type SourceResult } from "./common";

/**
 * Ontario hospitals that publish an ED wait readable with a plain request.
 * Each keeps its own metric label (see src/lib/metrics.ts). Power BI
 * dashboards are in ontario-powerbi.ts.
 */

const MAX_AGE_HOURS = 6;

/** Treat a reading older than MAX_AGE_HOURS as "no figure" rather than current. */
function fresh(ts: Date | null): boolean {
  if (!ts || Number.isNaN(ts.getTime())) return true; // no timestamp published: trust the page
  return Date.now() - ts.getTime() < MAX_AGE_HOURS * 3600_000;
}

/** "14-12-2026 17:45:02" or "2026-12-14 18:15:00" in Eastern time → Date (approximate DST-agnostic). */
function easternTime(s: string): Date | null {
  let m = s.match(/^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})/);
  let iso: string | null = null;
  if (m) iso = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
  if (m) iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`;
  if (!iso) return null;
  // Eastern is UTC-5 (EST) or UTC-4 (EDT); -5 is a safe upper bound for staleness.
  return new Date(`${iso}-05:00`);
}

// ---------------------------------------------------------------- Oculys
interface OculysSite {
  siteId: string;
  isDown: boolean;
  patientsWaiting: number | null;
  totalPatients: number | null;
  estimatedWaitTime: number | null; // hours
  lastUpdate: string;
  maxRoundHours: number;
  minRoundHours: number;
}

const NIAGARA: Authority = { slug: "niagara-health", name: "Niagara Health", url: "https://www.niagarahealth.on.ca/" };
const HSN: Authority = { slug: "health-sciences-north", name: "Health Sciences North", url: "https://hsnsudbury.ca/" };
const HHCC: Authority = { slug: "headwaters-health-care-centre", name: "Headwaters Health Care Centre", url: "https://www.headwatershealth.ca/" };

const OCULYS: {
  host: string;
  client: string;
  page: string;
  sites: Record<string, { name: string; city: string; type: "ED" | "UCC"; authority: Authority }>;
}[] = [
  {
    host: "nhs",
    client: "NHS",
    page: "https://www.niagarahealth.on.ca/site/emergency-department-wait-times",
    sites: {
      SCG: { name: "Marotta Family Hospital", city: "St. Catharines", type: "ED", authority: NIAGARA },
      GNG: { name: "Greater Niagara General Site", city: "Niagara Falls", type: "ED", authority: NIAGARA },
      WHS: { name: "Welland Site", city: "Welland", type: "ED", authority: NIAGARA },
      PCG: { name: "Port Colborne Urgent Care Centre", city: "Port Colborne", type: "UCC", authority: NIAGARA },
      DMH: { name: "Douglas Memorial Urgent Care Centre", city: "Fort Erie", type: "UCC", authority: NIAGARA },
    },
  },
  {
    host: "hsn",
    client: "HSN",
    page: "https://hsnsudbury.ca/en/Services-and-Specialties/Emergency-Services",
    sites: { HSN: { name: "Health Sciences North", city: "Sudbury", type: "ED", authority: HSN } },
  },
  {
    host: "hhcc",
    client: "HHCC",
    page: "https://www.headwatershealth.ca/",
    sites: { HHCC: { name: "Headwaters Health Care Centre", city: "Orangeville", type: "ED", authority: HHCC } },
  },
];

async function oculysSites(): Promise<Site[]> {
  const out: Site[] = [];
  for (const c of OCULYS) {
    const data = await fetchJson<{ sites: OculysSite[] }>(
      `https://${c.host}-predict.oculys.com/api/WaitTimes/?clientId=${c.client}`
    );
    for (const s of data.sites) {
      const meta = c.sites[s.siteId];
      if (!meta) continue;
      let wait: number | null = null;
      let band: string | null = null;
      const h = s.estimatedWaitTime;
      if (!s.isDown && typeof h === "number" && fresh(new Date(s.lastUpdate))) {
        // Mirror the hospital's own display limits rather than show false precision.
        if (h > s.maxRoundHours) {
          wait = Math.round(s.maxRoundHours * 60);
          band = `Over ${s.maxRoundHours} hrs`;
        } else if (h < s.minRoundHours) {
          wait = Math.round(s.minRoundHours * 60);
          band = `Under ${Math.round(s.minRoundHours * 60)} min`;
        } else {
          wait = Math.round((h * 60) / 5) * 5;
        }
      }
      out.push({
        ...meta,
        province: "ON",
        metric: "avg_wait_current",
        sourceUrl: c.page,
        website: meta.authority.url,
        reading: {
          waitMinutes: wait,
          waitBand: band,
          patientsWaiting: s.patientsWaiting,
          totalPatients: s.totalPatients,
          sourceTimestamp: s.lastUpdate,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return out;
}

// ---------------------------------------------------------------- WRHN
const WRHN: Authority = { slug: "waterloo-regional-health-network", name: "Waterloo Regional Health Network", url: "https://www.wrhn.ca/" };

async function wrhnSites(): Promise<Site[]> {
  const base = "https://www.wrhn.ca/wp-content/themes/wrhn-v2-theme/assets/data/current-emergency-waits-";
  const out: Site[] = [];
  for (const [key, name] of [
    ["midtown", "WRHN Midtown"],
    ["queens", "WRHN Queen's Blvd"],
  ] as const) {
    const d = await fetchJson<Record<string, string>>(`${base}${key}.json`);
    const mins = parseInt(d["arrival-to-md"], 10);
    const ts = easternTime(d["date-created"] ?? "");
    out.push({
      name,
      city: "Kitchener",
      province: "ON",
      type: "ED",
      authority: WRHN,
      metric: "longest_expected_wait",
      sourceUrl: "https://www.wrhn.ca/",
      website: "https://www.wrhn.ca/",
      reading: {
        waitMinutes: Number.isFinite(mins) && fresh(ts) ? mins : null,
        patientsWaiting: parseInt(d["patients-waiting"], 10) || null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    });
  }
  return out;
}

// ---------------------------------------------------------------- Windsor
async function windsorSites(): Promise<Site[]> {
  const page = "https://www.wrh.on.ca/";
  const d = await fetchJson<Record<string, { mean: number; waiting_count: number } | string>>(
    "https://www.transformsso.ca/ED_Wait_Time/data/metrics.json"
  );
  const ts = easternTime(String(d.timestamp ?? ""));
  const WRH: Authority = { slug: "windsor-regional-hospital", name: "Windsor Regional Hospital", url: page };
  const ESH: Authority = { slug: "erie-shores-healthcare", name: "Erie Shores HealthCare", url: "https://www.erieshoreshealthcare.ca/" };
  const map: Record<string, { name: string; city: string; authority: Authority }> = {
    wro: { name: "Windsor Regional Hospital – Ouellette Campus", city: "Windsor", authority: WRH },
    wrm: { name: "Windsor Regional Hospital – Metropolitan Campus", city: "Windsor", authority: WRH },
    esh: { name: "Erie Shores HealthCare", city: "Leamington", authority: ESH },
  };
  return Object.entries(map).map(([k, meta]) => {
    const v = d[k];
    const ok = typeof v === "object" && v && typeof v.mean === "number" && fresh(ts);
    return {
      ...meta,
      province: "ON",
      type: "ED" as const,
      metric: "avg_wait_current" as const,
      sourceUrl: "https://www.transformsso.ca/ED_Wait_Time/",
      website: meta.authority.url,
      reading: {
        waitMinutes: ok ? (v as { mean: number }).mean : null,
        patientsWaiting: typeof v === "object" && v ? v.waiting_count : null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    };
  });
}

// ---------------------------------------------------------------- LHSC
async function lhscSites(): Promise<Site[]> {
  const LHSC: Authority = { slug: "london-health-sciences-centre", name: "London Health Sciences Centre", url: "https://www.lhsc.on.ca/" };
  const adult = "https://www.lhsc.on.ca/adult-ed/emergency-department-wait-times";
  const kids = "https://www.lhsc.on.ca/emergency-department/childrens-hospital-emergency-department-wait-times";
  const marker = (html: string, key: string) =>
    html.match(new RegExp(`<!--Start:${key}-->([^<]*)<!--End:${key}-->`))?.[1]?.trim() ?? null;
  const a = await fetchText(adult);
  const c = await fetchText(kids);
  const mk = (name: string, prefix: string, html: string, page: string, metric: Site["metric"]): Site => {
    const value = marker(html, `${prefix}WaitTimeValue`);
    return {
      name,
      city: "London",
      province: "ON",
      type: "ED",
      authority: LHSC,
      metric,
      sourceUrl: page,
      website: page,
      reading: { waitMinutes: parseDuration(value), waitBand: value && /\.\d/.test(value) ? value.replace(/Hours?/i, "hrs") : null },
    };
  };
  return [
    mk("University Hospital", "UH", a, adult, "est_wait_less_urgent"),
    mk("Victoria Hospital", "VH", a, adult, "est_wait_less_urgent"),
    mk("Children's Hospital at London Health Sciences Centre", "CH", c, kids, "est_wait_physician"),
  ];
}

// ---------------------------------------------------------------- RVH Barrie
async function rvhSites(): Promise<Site[]> {
  const page = "https://bi.rvh.on.ca:444/SEQ_PublicFacing";
  const $ = cheerio.load(await fetchText(page));
  const text = $("body").text().replace(/\s+/g, " ");
  const wait = parseDuration(text.match(/Estimated Wait Time:\s*([^.]+)\./)?.[1] ?? null);
  const waiting = text.match(/Patients Waiting:\s*(\d+)/)?.[1];
  const total = text.match(/Total Patients:\s*(\d+)/)?.[1];
  return [
    {
      name: "Royal Victoria Regional Health Centre",
      city: "Barrie",
      province: "ON",
      type: "ED",
      authority: { slug: "royal-victoria-regional-health-centre", name: "Royal Victoria Regional Health Centre", url: "https://www.rvh.on.ca/" },
      metric: "est_wait_physician",
      sourceUrl: page,
      website: "https://www.rvh.on.ca/",
      reading: {
        waitMinutes: wait,
        patientsWaiting: waiting ? parseInt(waiting, 10) : null,
        totalPatients: total ? parseInt(total, 10) : null,
      },
    },
  ];
}

// ---------------------------------------------------------------- Brant
async function brantSites(): Promise<Site[]> {
  const d = await fetchJson<{ aveWaitMin: number; patientCount: number; lastUpdated: string }>(
    "https://api.ghdcdn.com/bchsseewait-web/v1/GetWaitData?view=er"
  );
  // "Friday December 11th,  10:01:10 PM" (no year, Eastern time)
  const m = d.lastUpdated?.match(/(\w+) (\d+)\w*,\s+(\d+):(\d+):\d+ (AM|PM)/);
  let ts: Date | null = null;
  if (m) {
    const now = new Date();
    let hr = parseInt(m[3], 10) % 12;
    if (m[5] === "PM") hr += 12;
    ts = new Date(`${m[1]} ${m[2]}, ${now.getFullYear()} ${hr}:${m[4]}:00 GMT-0500`);
    if (ts.getTime() > now.getTime() + 86400_000) ts = new Date(ts.getTime() - 365 * 86400_000);
  }
  return [
    {
      name: "Brantford General Hospital",
      city: "Brantford",
      province: "ON",
      type: "ED",
      authority: { slug: "brant-community-healthcare-system", name: "Brant Community Healthcare System", url: "https://www.bchsys.org/" },
      metric: "wait_90pct_physician",
      sourceUrl: "https://www.bchsys.org/",
      website: "https://www.bchsys.org/",
      reading: {
        // The feed has been seen stalled for days; only show a recent figure.
        waitMinutes: typeof d.aveWaitMin === "number" && ts && fresh(ts) ? d.aveWaitMin : null,
        patientsWaiting: d.patientCount ?? null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    },
  ];
}

export async function scrapeOntarioMore(): Promise<SourceResult> {
  const sites: Site[] = [];
  const errors: string[] = [];
  for (const [label, fn] of [
    ["Oculys (Niagara, HSN, Headwaters)", oculysSites],
    ["WRHN", wrhnSites],
    ["Windsor Regional / Erie Shores", windsorSites],
    ["LHSC", lhscSites],
    ["RVH", rvhSites],
    ["Brant", brantSites],
  ] as const) {
    try {
      sites.push(...(await fn()));
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const r = storeSites("Ontario hospitals (Niagara, HSN, Headwaters, WRHN, Windsor, LHSC, RVH, Brant)", sites);
  r.errors.unshift(...errors);
  return r;
}
