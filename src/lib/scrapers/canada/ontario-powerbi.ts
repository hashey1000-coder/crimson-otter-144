import { parseDuration, storeSites, type Authority, type Site, type SourceResult } from "./common";
import { easternWallClock, pbiQuery, type PbiValue } from "./powerbi";

/**
 * Ontario hospitals whose only public ED wait display is a Power BI
 * "Publish to web" report. Each report's `r` value comes from the iframe on
 * the hospital's own wait-times page (linked as sourceUrl). Field names were
 * read from each report's own visuals; the metric matches the hospital's own
 * description of its figure.
 */

const MAX_AGE_HOURS = 6;
const fresh = (d: Date | null) => !d || Number.isNaN(d.getTime()) || Date.now() - d.getTime() < MAX_AGE_HOURS * 3600_000;
const num = (v: PbiValue) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && /^\d+$/.test(v.trim()) ? parseInt(v, 10) : null);
const str = (v: PbiValue) => (typeof v === "string" && v.trim() && v.trim() !== "-" ? v.trim() : null);

/** "9:10" → 550 */
function hmm(v: PbiValue): number | null {
  const m = str(v)?.match(/^(\d+):(\d{2})$/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

/** "Last refreshed: Dec 20 2026 4:43am" (Eastern) → Date */
function lastRefreshed(v: PbiValue): Date | null {
  const m = str(v)?.match(/(\w{3}) (\d{1,2}) (\d{4}) (\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (!m) return null;
  let h = parseInt(m[4], 10) % 12;
  if (m[6].toLowerCase() === "pm") h += 12;
  return new Date(`${m[1]} ${m[2]}, ${m[3]} ${h}:${m[5]}:00 GMT-0500`);
}

/** "Dec 20, 05:01" (Eastern, no year) → Date */
function monthDayTime(v: PbiValue): Date | null {
  const m = str(v)?.match(/(\w{3}) (\d{1,2}), (\d{1,2}):(\d{2})/);
  if (!m) return null;
  const now = new Date();
  let d = new Date(`${m[1]} ${m[2]}, ${now.getUTCFullYear()} ${m[3]}:${m[4]}:00 GMT-0500`);
  if (d.getTime() > now.getTime() + 86400_000) d = new Date(d.getTime() - 365 * 86400_000);
  return d;
}

const A = (slug: string, name: string, url: string): Authority => ({ slug, name, url });
const OSLER = A("william-osler-health-system", "William Osler Health System", "https://www.williamoslerhs.ca/");
const LAKERIDGE = A("lakeridge-health", "Lakeridge Health", "https://www.lh.ca/");
const OAK = A("oak-valley-health", "Oak Valley Health", "https://www.oakvalleyhealth.ca/");
const SOUTHLAKE = A("southlake-health", "Southlake Health", "https://southlake.ca/");
const NHH = A("northumberland-hills-hospital", "Northumberland Hills Hospital", "https://www.nhh.ca/");
const PRHC = A("peterborough-regional-health-centre", "Peterborough Regional Health Centre", "https://www.prhc.on.ca/");
const CKHA = A("chatham-kent-health-alliance", "Chatham-Kent Health Alliance", "https://www.ckha.on.ca/");
const UHN = A("university-health-network", "University Health Network", "https://www.uhn.ca/");

type Builder = () => Promise<Site[]>;

const ON = { province: "ON" as const };

// ------------------------------------------------------------ William Osler
// One dataset holds all three sites; any of the three public reports reads it.
const osler: Builder = async () => {
  const page = "https://www.williamoslerhs.ca/areas-of-care/emergency-and-urgent-care/emergency-and-urgent-care-wait-times/";
  const T = "ED Wait TIme based on Last 3 hour Ref - External";
  const rows = await pbiQuery({ r: "eyJrIjoiZGVkMjUxMTMtZGVhNi00NzYxLTk2Y2UtYjk3MDczNjZkYzIwIiwidCI6ImRiMWU2ZDE2LTIzMWYtNDllZC1hYTUzLWNjZTk4YjViYTAyYiJ9" }, [
    { column: "Hospital", entity: T },
    { measure: "HH : MM Custom", entity: T },
  ]);
  const sites: Record<string, { name: string; city: string; type: "ED" | "UCC" }> = {
    BCH: { name: "Brampton Civic Hospital", city: "Brampton", type: "ED" },
    EGH: { name: "Etobicoke General Hospital", city: "Toronto", type: "ED" },
    PMC: { name: "Peel Memorial Centre Urgent Care", city: "Brampton", type: "UCC" },
  };
  return rows
    .filter(([code]) => typeof code === "string" && sites[code])
    .map(([code, text]) => ({
      ...sites[code as string],
      ...ON,
      authority: OSLER,
      metric: "wait_80pct_physician" as const,
      sourceUrl: page,
      website: OSLER.url,
      reading: { waitMinutes: parseDuration(str(text)) },
    }));
};

// ------------------------------------------------------------ Lakeridge
const lakeridge: Builder = async () => {
  const page = "https://edwt.lh.ca/";
  const E = "EpicEmailImport";
  const rows = await pbiQuery({ r: "eyJrIjoiYjA2MzQwN2UtNGMyZS00OGI2LWI5ZmEtYjlmZDE2ZjYyZDNjIiwidCI6ImVhNzNmNzUzLTY5NzYtNDE5ZS05NTJhLWQzZmQ3YWFlMGJhNCJ9" }, [
    { column: "Site", entity: E },
    { measure: "CombinedTotalWait", entity: E },
    { measure: "WaitingRoom", entity: E },
    { measure: "TotalPts", entity: E },
    { measure: "DataDate", entity: E },
  ]);
  const sites: Record<string, { name: string; city: string }> = {
    LHO: { name: "Oshawa Hospital", city: "Oshawa" },
    LHAP: { name: "Lakeridge Health Ajax Pickering", city: "Ajax" },
    LHB: { name: "Bowmanville Hospital", city: "Bowmanville" },
    LHPP: { name: "Port Perry Hospital", city: "Port Perry" },
  };
  // DataDate is only on the first row (the rest repeat it).
  const ts = monthDayTime(rows.find((r) => str(r[4]))?.[4] ?? null);
  return rows
    .filter(([code]) => typeof code === "string" && sites[code])
    .map(([code, range, waiting, total]) => {
      // "2 hr 29 min to\n3 hr 23 min" or "1 hr or less to\n1 hr 25 min"
      const text = str(range)?.replace(/\s+/g, " ") ?? null;
      const upper = text ? parseDuration(text.split(/ to /)[1] ?? null) : null;
      const ok = upper !== null && fresh(ts);
      return {
        ...sites[code as string],
        ...ON,
        type: "ED" as const,
        authority: LAKERIDGE,
        metric: "observed_wait_range_2h" as const,
        sourceUrl: page,
        website: LAKERIDGE.url,
        reading: {
          waitMinutes: ok ? upper : null,
          waitBand: ok ? text : null,
          patientsWaiting: num(waiting),
          totalPatients: num(total),
          sourceTimestamp: ts?.toISOString() ?? null,
        },
      };
    });
};

// ------------------------------------------------------------ Oak Valley
const oakValley: Builder = async () => {
  const out: Site[] = [];
  for (const s of [
    {
      r: "eyJrIjoiNDg1YjkzYzYtNmNiYS00NWExLTk2NGYtYzFkMGExNzcwYzhlIiwidCI6IjUyZmI1MDU3LTViOGItNGFlOC05Y2Y3LTgyNmUxM2NjNmEwYSJ9",
      table: "PublicAccess_MLPredictions_PIA_MSH",
      name: "Markham Stouffville Hospital",
      city: "Markham",
      page: "https://www.oakvalleyhealth.ca/emergency-wait-times-at-markham-stouffville-hospital/",
    },
    {
      r: "eyJrIjoiMzE1MGNkMTktN2E4YS00ZTkzLWE3MWQtMTBmNzM0YTJlNDE0IiwidCI6IjUyZmI1MDU3LTViOGItNGFlOC05Y2Y3LTgyNmUxM2NjNmEwYSJ9",
      table: "PublicAccess_MLPredictions_PIA_UXB",
      name: "Uxbridge Hospital",
      city: "Uxbridge",
      page: "https://www.oakvalleyhealth.ca/emergency-wait-times-at-uxbridge-hospital/",
    },
  ]) {
    const [row] = await pbiQuery({ r: s.r }, [
      { measure: "Formatted PIA Prediction", entity: s.table },
      { measure: "Last Refreshed", entity: s.table },
      { measure: "Maintenance Message", entity: s.table },
      { column: "PatientsWaitingCount", entity: s.table, agg: "sum" },
    ]);
    const ts = lastRefreshed(row?.[1] ?? null);
    const down = !!str(row?.[2] ?? null);
    out.push({
      name: s.name,
      city: s.city,
      ...ON,
      type: "ED",
      authority: OAK,
      metric: "est_wait_physician",
      sourceUrl: s.page,
      website: OAK.url,
      reading: {
        waitMinutes: !down && fresh(ts) ? parseDuration(str(row?.[0] ?? null)) : null,
        patientsWaiting: num(row?.[3] ?? null),
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    });
  }
  return out;
};

// ------------------------------------------------------------ Southlake
const southlake: Builder = async () => {
  const T = "PBI RP_EDWaittimeClock_Avg30Days";
  const [row] = await pbiQuery({ r: "eyJrIjoiZDAyODYxYzEtNDgxYy00ZjM0LTgxODMtYzdhODg2ZGM3NjI1IiwidCI6IjY1NzgwNjZhLWVhMWMtNDI1MC1hOTc1LWFhMDdiMmQxZTgyZiJ9" }, [
    { column: "CurWaitMinutes", entity: T, agg: "sum" },
    { column: "CurTobeSeen", entity: T, agg: "sum" },
    { column: "CurTotalPatients", entity: T, agg: "sum" },
    { column: "LoadDateTime", entity: T, agg: "max" },
  ]);
  const ts = easternWallClock(num(row?.[3] ?? null));
  return [
    {
      name: "Southlake Health – Newmarket Site",
      city: "Newmarket",
      ...ON,
      type: "ED",
      authority: SOUTHLAKE,
      metric: "avg_wait_recent",
      sourceUrl: "https://southlake.ca/ed-wait-times/",
      website: SOUTHLAKE.url,
      reading: {
        waitMinutes: fresh(ts) ? num(row?.[0] ?? null) : null,
        patientsWaiting: num(row?.[1] ?? null),
        totalPatients: num(row?.[2] ?? null),
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    },
  ];
};

// ------------------------------------------------------------ NHH and PRHC (same vendor template)
async function edPublicMetrics(r: string): Promise<{ wait: number | null; total: number | null; waiting: number | null; ts: Date | null }> {
  const M = "Measures Table";
  const [row] = await pbiQuery({ r }, [
    { measure: "Combined TAT Display", entity: M },
    { measure: "Patients Currently in ED", entity: M },
    { measure: "Patients Waiting for PIA", entity: M },
    { measure: "Refresh Time", entity: M },
  ]);
  const ts = easternWallClock(num(row?.[3] ?? null));
  return {
    wait: fresh(ts) ? parseDuration(str(row?.[0] ?? null)) : null,
    total: num(row?.[1] ?? null),
    waiting: num(row?.[2] ?? null),
    ts,
  };
}

const nhh: Builder = async () => {
  const d = await edPublicMetrics("eyJrIjoiZmE3MzVlY2YtZWM0Yi00NjhlLWI2NTgtNzYxOWZmODdlZDM5IiwidCI6ImRkMjMyMTRkLTYyNDItNDFhZi1iOTBlLTlmMDI5NTdlYmRiOCJ9");
  return [
    {
      name: "Northumberland Hills Hospital",
      city: "Cobourg",
      ...ON,
      type: "ED",
      authority: NHH,
      metric: "est_wait_physician",
      sourceUrl: "https://www.nhh.ca/patients/wait-times",
      website: NHH.url,
      reading: { waitMinutes: d.wait, patientsWaiting: d.waiting, totalPatients: d.total, sourceTimestamp: d.ts?.toISOString() ?? null },
    },
  ];
};

const prhc: Builder = async () => {
  const d = await edPublicMetrics("eyJrIjoiYmRlM2VhN2MtZTk0OC00NWU1LWE2ZjAtNThhY2Q5MDMzNzZmIiwidCI6ImRkMjMyMTRkLTYyNDItNDFhZi1iOTBlLTlmMDI5NTdlYmRiOCJ9");
  return [
    {
      name: "Peterborough Regional Health Centre",
      city: "Peterborough",
      ...ON,
      type: "ED",
      authority: PRHC,
      metric: "avg_wait_recent",
      sourceUrl: "https://www.prhc.on.ca/healthcare-services/ed-wait-times/",
      website: PRHC.url,
      reading: { waitMinutes: d.wait, patientsWaiting: d.waiting, totalPatients: d.total, sourceTimestamp: d.ts?.toISOString() ?? null },
    },
  ];
};

// ------------------------------------------------------------ Chatham-Kent
const ckha: Builder = async () => {
  const page = "https://www.ckha.on.ca/ed-wait-times/";
  const out: Site[] = [];
  for (const s of [
    {
      r: "eyJrIjoiNzNmY2ZjYzctNTdjNy00ZTg4LTkyNTEtYjE5NTg1NzcyMjY2IiwidCI6IjQxM2ZjYjE5LTM0ODktNDY5ZS04MmVlLTllZjU0YTUzZGYzNSJ9",
      pia: "Hourly PIA Data CKC",
      name: "Chatham-Kent Health Alliance (Chatham)",
      city: "Chatham",
    },
    {
      r: "eyJrIjoiMWY3NzBlODktNjVlYy00Njg4LTg0OGItMzFhNmU1OGMzOWQ3IiwidCI6IjQxM2ZjYjE5LTM0ODktNDY5ZS04MmVlLTllZjU0YTUzZGYzNSJ9",
      pia: "Hourly PIA Data CKW",
      name: "Chatham – Kent Health Alliance – Wallaceburg Site",
      city: "Wallaceburg",
    },
  ]) {
    const [row] = await pbiQuery({ r: s.r }, [
      { measure: "Display Value", entity: s.pia },
      { column: "Run Date & Time", entity: "Hourly Currently Treating Data", agg: "max" },
    ]);
    const ts = easternWallClock(num(row?.[1] ?? null));
    // Shown as whole hours ("7 HOURS").
    const hours = num(row?.[0] ?? null);
    out.push({
      name: s.name,
      city: s.city,
      ...ON,
      type: "ED",
      authority: CKHA,
      metric: "est_wait_physician",
      sourceUrl: page,
      website: CKHA.url,
      reading: {
        waitMinutes: hours !== null && fresh(ts) ? hours * 60 : null,
        waitBand: hours !== null && fresh(ts) ? `${hours} hr${hours === 1 ? "" : "s"}` : null,
        sourceTimestamp: ts?.toISOString() ?? null,
      },
    });
  }
  return out;
};

// ------------------------------------------------------------ UHN
const uhn: Builder = async () => {
  const page = "https://www.uhn.ca/PatientsFamilies/Visit_UHN/Emergency/Pages/ED_wait_times.aspx";
  const r = "eyJrIjoiYjdmYTA2ZGEtZjIyOS00MzZhLThjMzQtNmIxYjgyODA3NmI2IiwidCI6ImQ5MGRjZTA1LTA2M2QtNDE0Zi1hZWZlLWMyOTJmZjE4ZDhiMCJ9";
  const E = "epic EDWaitTime";
  const rows = await pbiQuery({ r }, [
    { column: "Arrival Dep", entity: E },
    { measure: "ED Wait Time 80th percentile filtered", entity: E },
  ]);
  const [tsRow] = await pbiQuery({ r }, [{ column: "RefreshTime", entity: "epic EDWaitTimeLastRefreshTime", agg: "max" }]);
  const ts = easternWallClock(num(tsRow?.[0] ?? null));
  const sites: Record<string, { name: string }> = {
    "TG-EMERGENCY": { name: "Toronto General Hospital" },
    "TW-EMERGENCY": { name: "Toronto Western Hospital" },
  };
  return rows
    .filter(([dep]) => typeof dep === "string" && sites[dep])
    .map(([dep, wait]) => ({
      ...sites[dep as string],
      city: "Toronto",
      ...ON,
      type: "ED" as const,
      authority: UHN,
      metric: "wait_80pct_physician" as const,
      sourceUrl: page,
      website: UHN.url,
      reading: { waitMinutes: fresh(ts) ? hmm(wait) : null, sourceTimestamp: ts?.toISOString() ?? null },
    }));
};

export async function scrapeOntarioPowerBI(): Promise<SourceResult> {
  const sites: Site[] = [];
  const errors: string[] = [];
  for (const [label, fn] of [
    ["William Osler", osler],
    ["Lakeridge", lakeridge],
    ["Oak Valley", oakValley],
    ["Southlake", southlake],
    ["Northumberland Hills", nhh],
    ["Peterborough", prhc],
    ["Chatham-Kent", ckha],
    ["UHN", uhn],
  ] as const) {
    try {
      sites.push(...(await fn()));
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  const r = storeSites("Ontario hospitals (Power BI: Osler, Lakeridge, Oak Valley, Southlake, NHH, PRHC, CKHA, UHN)", sites);
  r.errors.unshift(...errors);
  return r;
}
