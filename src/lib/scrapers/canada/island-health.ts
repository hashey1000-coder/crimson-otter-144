import * as cheerio from "cheerio";
import { fetchText, parseDuration, storeSites, type Site, type SourceResult } from "./common";

const PAGE = "https://www.islandhealth.ca/find-care";
const AUTH = { slug: "island-health", name: "Island Health", url: PAGE };

export async function scrapeIslandHealth(): Promise<SourceResult> {
  const $ = cheerio.load(await fetchText(PAGE));
  const sites: Site[] = [];
  $(".emergency-departments.token").each((_, el) => {
    const link = $(el).find(".token-name a");
    const rawName = link.text().replace(/\s+/g, " ").trim();
    if (!rawName) return;
    const href = link.attr("href") ?? "";
    const isUrgent = /urgent-care/.test(href) || /Urgent Care/i.test(rawName);
    const name = rawName.replace(/\s+(ED|Emergency Department)$/i, "").trim();
    const cityProv = $(el).find(".field--name-field-city-and-province").text().trim();
    const hours = $(el).find(".field--name-field-hours-of-operation").text().trim();
    const waitText = $(el).find(".wait-time .inner").text().replace(/\s+/g, " ").trim();
    const minutes = parseDuration(waitText);
    sites.push({
      name,
      type: isUrgent ? "UCC" : "ED",
      city: cityProv.replace(/,\s*BC$/, "") || null,
      province: "BC",
      authority: AUTH,
      // Island Health only posts a figure for its eight larger EDs; the rest
      // show OPEN/CLOSED only.
      metric: minutes !== null ? "est_wait_after_triage" : "none",
      sourceUrl: PAGE,
      website: href ? new URL(href, PAGE).toString() : null,
      openingHours: hours || null,
      reading: minutes !== null ? { waitMinutes: minutes } : undefined,
    });
  });
  return storeSites("Island Health", sites);
}
