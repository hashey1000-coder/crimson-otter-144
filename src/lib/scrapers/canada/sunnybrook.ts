import * as cheerio from "cheerio";
import { fetchText, parseDuration, storeSites, type SourceResult } from "./common";

const FEED = "https://www2.sunnybrook.ca/extras/edwaittimes/";
const PAGE = "https://sunnybrook.ca/wait";

export async function scrapeSunnybrook(): Promise<SourceResult> {
  const $ = cheerio.load(await fetchText(FEED));
  const text = $("body").text().replace(/\s+/g, " ");
  const m = text.match(/seen within ([^.*]+?)(?:\s*Number of patients|\*|$)/i);
  const minutes = m ? parseDuration(m[1]) : null;
  const inEd = text.match(/In Emergency Department:\s*(\d+)/i);
  const waiting = text.match(/Waiting for physician:\s*(\d+)/i);
  return storeSites("Sunnybrook Health Sciences Centre", [
    {
      name: "Sunnybrook Health Sciences Centre",
      type: "ED",
      city: "Toronto",
      province: "ON",
      authority: { slug: "sunnybrook-health-sciences-centre", name: "Sunnybrook Health Sciences Centre", url: PAGE },
      metric: "predicted_wait_majority",
      sourceUrl: PAGE,
      website: PAGE,
      address: "2075 Bayview Ave, Toronto, ON",
      openingHours: "Open 24 hours, 7 days a week",
      reading: {
        waitMinutes: minutes,
        patientsWaiting: waiting ? parseInt(waiting[1], 10) : null,
        totalPatients: inEd ? parseInt(inEd[1], 10) : null,
      },
    },
  ]);
}
