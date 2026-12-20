import * as cheerio from "cheerio";
import { fetchJson, fetchText, parseDuration, storeSites, type Authority, type Site, type SourceResult } from "./common";

/**
 * More Ontario hospitals that publish an ED wait readable with a plain GET.
 * Checked 2026-12-20; each source's own definition decides the metric key.
 *
 *  - Oculys "predict" pages (Ross Memorial, Espanola, Stevenson Memorial,
 *    West Parry Sound): every page says the figure is the estimated wait from
 *    triage to being seen by a doctor (or nurse practitioner).
 *  - North Bay Regional: "Estimated wait time" for non-urgent patients to see
 *    a physician (edwait.nbrhc.on.ca, Google-Visualization table rendered server side).
 *  - Georgian Bay General (Midland): RVH-hosted "Smart ED Queue" page with an
 *    "Estimated Wait Time", same system as RVH Barrie.
 *
 * Power BI dashboards are in ontario-powerbi.ts. Not scraped: Cloudflare
 * challenge (Kingston, Montfort, Sault Area), unreachable from outside Canada
 * (Trillium API, Halton), counts-only (Collingwood), offline (Cambridge).
 */

const MAX_AGE_HOURS = 6;

function fresh(ts: Date | null): boolean {
  if (!ts || Number.isNaN(ts.getTime())) return true; // no timestamp published: trust the page
  return Date.now() - ts.getTime() < MAX_AGE_HOURS * 3600_000;
}

/** Eastern wall-clock parts → Date. Uses -05:00 (EST), a safe upper bound for staleness. */
function eastern(y: number, mo: number, d: number, h: number, mi: number): Date {
  const p = (n: number) => String(n).padStart(2, "0");
  return new Date(`${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}:00-05:00`);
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

const OCULYS: {
  host: string;
  client: string;
  site: { name: string; city: string; authority: Authority };
}[] = [
  {
    host: "rmh",
    client: "RMH",
    site: {
      name: "Ross Memorial Hospital",
      city: "Lindsay",
      authority: { slug: "ross-memorial-hospital", name: "Ross Memorial Hospital", url: "https://rmh.org/" },
    },
  },
  {
    host: "erhhc",
    client: "ERHHC",
    site: {
      name: "Espanola Regional Hospital",
      city: "Espanola",
      authority: {
        slug: "espanola-regional-hospital-and-health-centre",
        name: "Espanola Regional Hospital and Health Centre",
        url: "https://espanolaregionalhospital.ca/",
      },
    },
  },
  {
    host: "smh",
    client: "SMH",
    site: {
      name: "Stevenson Memorial Hospital",
      city: "Alliston",
      authority: { slug: "stevenson-memorial-hospital", name: "Stevenson Memorial Hospital", url: "https://www.stevensonhospital.ca/" },
    },
  },
  {
    host: "wpshc",
    client: "WPSHC",
    site: {
      name: "West Parry Sound Health Centre",
      city: "Parry Sound",
      authority: { slug: "west-parry-sound-health-centre", name: "West Parry Sound Health Centre", url: "https://www.wpshc.com/" },
    },
  },
];

/** Per-client errors go to `errs` so one dead client does not hide the others. */
async function oculysSites(errs: string[]): Promise<Site[]> {
  const out: Site[] = [];
  for (const c of OCULYS) {
    try {
      const data = await fetchJson<{ sites: OculysSite[] }>(
        `https://${c.host}-predict.oculys.com/api/WaitTimes/?clientId=${c.client}`
      );
      const s = data.sites.find((x) => x.siteId === c.client) ?? data.sites[0];
      if (!s) throw new Error("no sites in feed");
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
          band = s.minRoundHours >= 1 ? `Under ${s.minRoundHours} hr${s.minRoundHours === 1 ? "" : "s"}` : `Under ${Math.round(s.minRoundHours * 60)} min`;
        } else {
          wait = Math.round((h * 60) / 5) * 5;
        }
      }
      const page = `https://${c.host}-predict.oculys.com/`;
      out.push({
        ...c.site,
        type: "ED",
        province: "ON",
        metric: "est_wait_physician",
        sourceUrl: page,
        website: c.site.authority.url,
        reading: {
          waitMinutes: wait,
          waitBand: band,
          patientsWaiting: s.patientsWaiting,
          totalPatients: s.totalPatients,
          sourceTimestamp: s.lastUpdate,
        },
      });
    } catch (err) {
      errs.push(`Oculys ${c.client}: ${err instanceof Error ? err.message : String(err)}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return out;
}

// ---------------------------------------------------------------- North Bay
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

async function northBaySites(): Promise<Site[]> {
  const feed = "https://edwait.nbrhc.on.ca/web/";
  const page = "https://nbrhc.on.ca/patients-visitors/visiting-us/time-spent-in-the-emergency-department/";
  const $ = cheerio.load(await fetchText(feed));
  const text = $("body").text().replace(/\s+/g, " ");
  // Header row "Estimated wait time | Longest wait time", then the values "7h 5m 8h 22m".
  const vals = [...text.matchAll(/(\d+)\s*h\s*(\d+)\s*m\b/g)].map((m) => parseInt(m[1], 10) * 60 + parseInt(m[2], 10));
  if (!/Estimated wait time/i.test(text)) throw new Error("layout changed: no 'Estimated wait time' header");
  const est = vals.length ? vals[0] : null;
  const total = text.match(/Total patients\s*(\d+)/i)?.[1];
  const waiting = text.match(/Patients waiting to be seen\s*(\d+)/i)?.[1];
  // "Last updated: December 20, 2026 04:30" (Eastern)
  const lu = text.match(/Last updated:\s*([A-Za-z]+) (\d{1,2}), (\d{4}) (\d{1,2}):(\d{2})/);
  let ts: Date | null = null;
  if (lu) {
    const mo = MONTHS.indexOf(lu[1].toLowerCase()) + 1;
    if (mo > 0) ts = eastern(+lu[3], mo, +lu[2], +lu[4], +lu[5]);
  }
  return [
    {
      name: "North Bay Regional Health Centre",
      city: "North Bay",
      province: "ON",
      type: "ED",
      authority: { slug: "north-bay-regional-health-centre", name: "North Bay Regional Health Centre", url: "https://nbrhc.on.ca/" },
      metric: "est_wait_less_urgent",
      sourceUrl: page,
      website: "https://nbrhc.on.ca/",
      reading: {
        waitMinutes: est !== null && fresh(ts) ? est : null,
        patientsWaiting: waiting ? parseInt(waiting, 10) : null,
        totalPatients: total ? parseInt(total, 10) : null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    },
  ];
}

// ---------------------------------------------------------------- Georgian Bay General (Smart ED Queue)
async function gbghSites(): Promise<Site[]> {
  const feed = "https://bi.rvh.on.ca:8443/GBGHSEQ_PublicFacing";
  const $ = cheerio.load(await fetchText(feed));
  const text = $("body").text().replace(/\s+/g, " ");
  const wait = parseDuration(text.match(/Estimated Wait Time:\s*([^.]+)\./)?.[1] ?? null);
  const waiting = text.match(/Patients Waiting:\s*(\d+)/)?.[1];
  const total = text.match(/Total Patients:\s*(\d+)/)?.[1];
  // "Updated as of 12/20/2026 4:46:01 AM" (Eastern)
  const u = text.match(/Updated as of (\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):\d{2} (AM|PM)/);
  let ts: Date | null = null;
  if (u) {
    let hr = parseInt(u[4], 10) % 12;
    if (u[6] === "PM") hr += 12;
    ts = eastern(+u[3], +u[1], +u[2], hr, +u[5]);
  }
  return [
    {
      name: "Georgian Bay General Hospital",
      city: "Midland",
      province: "ON",
      type: "ED",
      authority: { slug: "georgian-bay-general-hospital", name: "Georgian Bay General Hospital", url: "https://gbgh.on.ca/" },
      metric: "est_wait_physician",
      sourceUrl: "https://gbgh.on.ca/programs-and-services/emergency-department/wait-times-clock/",
      website: "https://gbgh.on.ca/",
      reading: {
        waitMinutes: wait !== null && fresh(ts) ? wait : null,
        patientsWaiting: waiting ? parseInt(waiting, 10) : null,
        totalPatients: total ? parseInt(total, 10) : null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    },
  ];
}

export async function scrapeOntarioExtra(): Promise<SourceResult> {
  const sites: Site[] = [];
  const errors: string[] = [];
  for (const [label, fn] of [
    ["Oculys (Ross Memorial, Espanola, Stevenson, West Parry Sound)", () => oculysSites(errors)],
    ["North Bay Regional", northBaySites],
    ["Georgian Bay General", gbghSites],
  ] as const) {
    try {
      sites.push(...(await fn()));
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const r = storeSites("Ontario hospitals (Ross Memorial, Espanola, Stevenson, West Parry Sound, North Bay, Georgian Bay General)", sites);
  r.errors.unshift(...errors);
  return r;
}
