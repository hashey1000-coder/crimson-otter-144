import { fetchJson, fetchText, storeSites, type Site, type SourceResult } from "./common";

const API = "https://edwaittimes.ca/api/wait-times";
const PAGE = "https://edwaittimes.ca/";

interface BcLocation {
  name: string;
  type: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  website: string | null;
  phone: string | null;
  open247: boolean;
  showWaitTimes: boolean;
  status: string;
  waitTime: { waitTimeMinutes: number | null; createdAt: string; status?: string } | null;
}

// edwaittimes.ca covers several operators; attribute each site by its website.
function authorityFor(website: string | null, name: string) {
  const w = (website ?? "").toLowerCase();
  if (w.includes("fraserhealth")) return { slug: "fraser-health", name: "Fraser Health", url: "https://www.fraserhealth.ca/" };
  if (w.includes("providencehealthcare") || /St\. Paul|Mount Saint Joseph/.test(name))
    return { slug: "providence-health-care", name: "Providence Health Care", url: "https://www.providencehealthcare.org/" };
  if (w.includes("bcchildrens") || /Children/.test(name))
    return { slug: "provincial-health-services-authority", name: "Provincial Health Services Authority", url: "https://www.phsa.ca/" };
  return { slug: "vancouver-coastal-health", name: "Vancouver Coastal Health", url: "https://www.vch.ca/" };
}

function cityFrom(address: string): string | null {
  // "920 West 10th Ave, Vancouver, BC, V5Z 1M9" → Vancouver
  const parts = address.split(",").map((p) => p.trim());
  const bcIdx = parts.findIndex((p) => /^BC\b/.test(p) || / BC\b/.test(p));
  if (bcIdx > 0) {
    const cand = parts[bcIdx].replace(/\s*BC.*$/, "").trim() || parts[bcIdx - 1];
    if (cand && !/\d/.test(cand)) return cand;
  }
  const c = parts.find((p, i) => i > 0 && !/\d/.test(p) && !/^BC$/.test(p));
  return c ?? null;
}

/**
 * The API keeps returning a number for part-time departments after they close
 * (e.g. Whistler). edwaittimes.ca's own server-rendered page marks each card
 * "Closed", so read that and drop figures for closed departments. If the page
 * can't be read, fall back to the API alone.
 */
async function closedIds(): Promise<Set<string>> {
  const out = new Set<string>();
  try {
    const html = await fetchText("https://edwaittimes.ca/legacy");
    for (const chunk of html.split('<li id="').slice(1)) {
      const id = chunk.slice(0, chunk.indexOf('"'));
      // The status badges sit in the first part of each card, before the name.
      const head = chunk.slice(0, chunk.indexOf("<h3") > 0 ? chunk.indexOf("<h3") : 1500);
      if (/>Closed</.test(head)) out.add(id);
    }
  } catch {
    /* fall back to API-only behaviour */
  }
  return out;
}

const MAX_AGE_MS = 6 * 3600_000;

export async function scrapeBC(): Promise<SourceResult> {
  const data = await fetchJson<(BcLocation & { id: string })[]>(API);
  const closed = await closedIds();
  const sites: Site[] = data
    .filter((l) => l.status === "published")
    .map((l) => {
      const fresh = !!l.waitTime?.createdAt && Date.now() - new Date(l.waitTime.createdAt).getTime() < MAX_AGE_MS;
      const live =
        l.showWaitTimes && l.waitTime && typeof l.waitTime.waitTimeMinutes === "number" && fresh && !closed.has(l.id);
      return {
        name: l.name,
        type: l.type === "ed" ? "ED" : "UCC",
        city: cityFrom(l.address),
        province: "BC",
        authority: authorityFor(l.website, l.name),
        metric: l.showWaitTimes ? "wait_90pct_physician" : "none",
        sourceUrl: PAGE,
        website: l.website,
        address: l.address,
        postalCode: l.address.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/)?.[0] ?? null,
        phone: l.phone,
        lat: l.latitude,
        lng: l.longitude,
        openingHours: l.open247 ? "Open 24 hours, 7 days a week" : null,
        reading: l.showWaitTimes
          ? {
              waitMinutes: live ? (l.waitTime!.waitTimeMinutes as number) : null,
              sourceTimestamp: l.waitTime?.createdAt ? l.waitTime.createdAt.replace("T", " ").replace(/\.\d+Z$/, "") : null,
            }
          : undefined,
      } satisfies Site;
    });
  return storeSites("edwaittimes.ca (BC Lower Mainland)", sites);
}
