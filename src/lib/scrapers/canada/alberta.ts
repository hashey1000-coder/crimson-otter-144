import { fetchJson, parseDuration, storeSites, type Site, type SourceResult } from "./common";

const API = "https://www.albertahealthservices.ca/Webapps/WaitTimes/api/waittimes/en";
const PAGE = "https://www.albertahealthservices.ca/waittimes/waittimes.aspx";

interface AhsSite {
  Name: string;
  Category: string;
  WaitTime: string;
  URL: string;
  Note: string;
  TimesUnavailable: string;
  Address: string;
  GoogleMapsLinkDirection: string;
}
type AhsResponse = Record<string, Record<string, AhsSite[]>>;

const AHS = { slug: "alberta-health-services", name: "Alberta Health Services", url: PAGE };
// Grey Nuns and Misericordia are run by Covenant Health; AHS publishes their waits.
const COVENANT = { slug: "covenant-health", name: "Covenant Health", url: "https://www.covenanthealth.ca/" };

function split(v: string | null | undefined): string[] {
  return (v ?? "").split("[;]").map((s) => s.trim());
}

function cityFrom(address: string): { city: string | null; postal: string | null } {
  const a = address.replace(/\s+/g, " ").trim();
  const postal = a.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/)?.[0] ?? null;
  const m = a.match(/(?:NW|NE|SW|SE|S|N|E|W|Drive|Road|Street|Avenue|Ave|Trail|Boulevard|Common|Way|Plaza|Centre)\s+([A-Z][A-Za-z.' ]+?)\s+Alberta/);
  const city = m ? m[1].trim().replace(/^(?:NW|NE|SW|SE|N|S|E|W)\s+/, "") : null;
  return { city, postal };
}

export async function scrapeAlberta(): Promise<SourceResult> {
  const data = await fetchJson<AhsResponse>(API);
  const sites: Site[] = [];
  for (const categories of Object.values(data)) {
    for (const [category, list] of Object.entries(categories)) {
      for (const raw of list) {
        const names = split(raw.Name);
        const waits = split(raw.WaitTime);
        const unavailable = split(raw.TimesUnavailable);
        const addresses = split(raw.Address);
        const notes = split(raw.Note);
        const coords = raw.GoogleMapsLinkDirection?.match(/query=(-?\d+\.\d+),(-?\d+\.\d+)/);
        names.forEach((name, i) => {
          if (!name) return;
          const address = (addresses[i] ?? addresses[0] ?? "").replace(/\s+/g, " ").trim();
          const { city, postal } = cityFrom(address);
          const isUnavailable = (unavailable[i] ?? unavailable[0]) === "True";
          const waitText = waits[i] ?? waits[0];
          const minutes = isUnavailable ? null : parseDuration(waitText);
          const note = (notes[i] ?? notes[0] ?? "")
            .replace(/<br\s*\/?>/gi, ". ")
            .replace(/&amp;/g, "&")
            .replace(/\s+/g, " ")
            .trim();
          sites.push({
            name: name.replace(/^Fort Sask Community Hospital$/, "Fort Saskatchewan Community Hospital"),
            type: category === "Urgent" ? "UCC" : "ED",
            city,
            province: "AB",
            authority: /Grey Nuns|Misericordia/.test(name) ? COVENANT : AHS,
            metric: "est_wait_physician",
            sourceUrl: PAGE,
            website: raw.URL || null,
            address: address || null,
            postalCode: postal,
            lat: coords ? parseFloat(coords[1]) : null,
            lng: coords ? parseFloat(coords[2]) : null,
            openingHours: note || null,
            reading: { waitMinutes: minutes },
          });
        });
      }
    }
  }
  return storeSites("Alberta Health Services", sites);
}
