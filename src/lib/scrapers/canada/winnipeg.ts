import * as cheerio from "cheerio";
import { fetchText, parseDuration, storeSites, type Site, type SourceResult } from "./common";

const PAGES = [
  { url: "https://wrha.mb.ca/wait-times/emergency/", type: "ED" as const },
  { url: "https://wrha.mb.ca/wait-times/urgent-care/", type: "UCC" as const },
];
const AUTH = { slug: "winnipeg-regional-health-authority", name: "Winnipeg Regional Health Authority", url: "https://wrha.mb.ca/wait-times/" };

export async function scrapeWinnipeg(): Promise<SourceResult> {
  const sites: Site[] = [];
  for (const page of PAGES) {
    const $ = cheerio.load(await fetchText(page.url));
    $("table tbody tr").each((_, tr) => {
      const facility = $(tr).find('td[data-label="Facility"]');
      const name = facility.text().replace(/\s+/g, " ").trim();
      if (!name) return;
      const num = (label: string) => {
        const v = $(tr).find(`td[data-label="${label}"]`).text().trim();
        return /^\d+$/.test(v) ? parseInt(v, 10) : null;
      };
      const waitText = $(tr).find('td[data-label="Wait Time"]').text().trim();
      const minutes = parseDuration(waitText);
      sites.push({
        name: name.replace(/^Health Sciences Centre - (Adult|Children's)$/, "Health Sciences Centre ($1)"),
        type: page.type,
        city: "Winnipeg",
        province: "MB",
        authority: AUTH,
        metric: "est_wait_physician",
        sourceUrl: page.url,
        website: facility.find("a").attr("href") ?? null,
        reading: {
          waitMinutes: minutes,
          waitBand: minutes !== null && /\./.test(waitText) ? waitText : null,
          patientsWaiting: num("Waiting"),
          totalPatients: (() => {
            const w = num("Waiting");
            const t = num("Treating");
            return w !== null && t !== null ? w + t : null;
          })(),
        },
      });
    });
  }
  return storeSites("Winnipeg Regional Health Authority", sites);
}
