import { fetchJson, storeSites, type Site, type SourceResult } from "./common";

const BASE = "https://waittimes.stjoes.ca/api/ExternalEmergencyWaitTimes";
const PAGE = "https://www.hamiltonemergencywaittimes.ca/";

interface WaitResponse {
  currentSixHourAverageWaitTime: { asOf: string; averageMinutes: number | null } | null;
  siteClassCode: number;
  name: string;
  addressLineOne: string | null;
  hoursOfOperation: string | null;
  directionsURL: string | null;
  currentlyOpen: boolean;
}

const AUTH: Record<string, { slug: string; name: string; url: string }> = {
  HHS: { slug: "hamilton-health-sciences", name: "Hamilton Health Sciences", url: PAGE },
  SJHH: { slug: "st-josephs-healthcare-hamilton", name: "St. Joseph's Healthcare Hamilton", url: PAGE },
};

export async function scrapeHamilton(): Promise<SourceResult> {
  const orgs = await fetchJson<Record<string, string[]>>(`${BASE}/GetOrganizationsAndSites`);
  const sites: Site[] = [];
  for (const [org, siteCodes] of Object.entries(orgs)) {
    for (const code of siteCodes) {
      const r = await fetchJson<WaitResponse>(
        `${BASE}/GetWaitTime?organization=${encodeURIComponent(org)}&site=${encodeURIComponent(code)}`
      );
      const addr = (r.addressLineOne ?? "").replace(/\s+/g, " ").trim();
      const city = addr.match(/\b(Hamilton|Grimsby|Stoney Creek|Ancaster|Dundas)\b/)?.[1] ?? "Hamilton";
      const isUcc = /Urgent Care/i.test(r.name) || code === "UCC";
      const avg = r.currentSixHourAverageWaitTime?.averageMinutes;
      sites.push({
        name: r.name.replace(/’/g, "'"),
        type: isUcc ? "UCC" : "ED",
        city,
        province: "ON",
        authority: AUTH[org] ?? { slug: org.toLowerCase(), name: org, url: PAGE },
        metric: "avg_wait_6h",
        sourceUrl: PAGE,
        website: r.directionsURL,
        address: addr || null,
        postalCode: addr.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/)?.[0] ?? null,
        openingHours: r.hoursOfOperation,
        reading: {
          waitMinutes: r.currentlyOpen && typeof avg === "number" ? avg : null,
        },
      });
    }
  }
  return storeSites("Hamilton (HHS and St. Joseph's)", sites);
}
