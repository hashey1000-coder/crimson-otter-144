import { type SourceResult } from "./canada/common";
import { scrapeAlberta } from "./canada/alberta";
import { scrapeBC } from "./canada/bc";
import { scrapeIslandHealth } from "./canada/island-health";
import { scrapeQuebec } from "./canada/quebec";
import { scrapeHamilton } from "./canada/hamilton";
import { scrapeSunnybrook } from "./canada/sunnybrook";
import { scrapeWinnipeg } from "./canada/winnipeg";
import { scrapeOntarioMore } from "./canada/ontario-more";
import { scrapeNewBrunswick } from "./canada/new-brunswick";
import { scrapeAtlantic } from "./canada/atlantic";
import { scrapeOntarioExtra } from "./canada/ontario-extra";
import { scrapeOntarioPowerBI } from "./canada/ontario-powerbi";
import { seedDirectory } from "../seed/directory";

export type ScrapeResult = SourceResult;

/**
 * Live sources, each read with a plain HTTP request. Sources we deliberately
 * do NOT scrape: Health PEI (Radware bot wall; the operator forbids automated
 * solving), Newfoundland and Labrador (publishes no live waits), Ontario
 * hospitals that block or don't answer plain requests (Trillium, Halton,
 * Kingston, Montfort, Sault Area). Power BI dashboards are read through their
 * public embed queries (ontario-powerbi.ts).
 */
export const LIVE_SOURCES: { name: string; run: () => Promise<SourceResult> }[] = [
  { name: "Alberta Health Services", run: scrapeAlberta },
  { name: "edwaittimes.ca (BC Lower Mainland)", run: scrapeBC },
  { name: "Island Health", run: scrapeIslandHealth },
  { name: "Québec.ca + MSSS open data", run: scrapeQuebec },
  { name: "Hamilton (HHS and St. Joseph's)", run: scrapeHamilton },
  { name: "Sunnybrook Health Sciences Centre", run: scrapeSunnybrook },
  { name: "Winnipeg Regional Health Authority", run: scrapeWinnipeg },
  { name: "Ontario hospitals (various)", run: scrapeOntarioMore },
  { name: "Ontario hospitals (Oculys, North Bay, Georgian Bay)", run: scrapeOntarioExtra },
  { name: "Ontario hospitals (Power BI)", run: scrapeOntarioPowerBI },
  { name: "New Brunswick ED visit duration", run: scrapeNewBrunswick },
  { name: "Nova Scotia Health predicted waits", run: scrapeAtlantic },
];

export async function runAllScrapers(): Promise<ScrapeResult[]> {
  const results: ScrapeResult[] = [];
  for (const source of LIVE_SOURCES) {
    try {
      results.push(await source.run());
    } catch (err) {
      results.push({
        source: source.name,
        success: false,
        hospitalsUpdated: 0,
        errors: [err instanceof Error ? err.message : String(err)],
      });
    }
  }
  // Directory last: live departments keep their names; it adds the rest and
  // fills in coordinates.
  const dir = seedDirectory();
  results.push({ ...dir, success: dir.errors.length === 0 });
  return results;
}
