import * as cheerio from "cheerio";
import { UA, fetchText, storeSites, type Site, type SourceResult } from "./common";

/**
 * Quebec. Two official sources:
 *  - Québec.ca "Situation dans les urgences": server-rendered results, 10 per
 *    page, with the estimated wait for a non-priority case, people waiting and
 *    total people in the ED. The page carries a reCAPTCHA for some actions; we
 *    only read what a normal page request returns and never interact with it.
 *  - MSSS hourly CSV on Données Québec (CC-BY 4.0): stretcher occupancy and
 *    the operating establishment. Joined by normalised facility name.
 */
const PAGE =
  "https://www.quebec.ca/sante/systeme-et-services-de-sante/organisation-des-services/donnees-systeme-sante-quebecois-services/situation-urgences";
const CSV =
  "https://msss.gouv.qc.ca/professionnels/statistiques/documents/urgences/Releve_horaire_urgences_7jours_nbpers.csv";
const MAX_PAGES = 20;

const ACRONYMS = new Set(["CHU", "CHUM", "CUSM", "CISSS", "CIUSSS", "CRSSS", "CSSS", "UL", "MUHC"]);

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function prettyEstablishment(raw: string): string {
  const s = raw.trim();
  if (/^SANT[ÉE] QU[ÉE]BEC\b/i.test(s)) {
    const rest = s.replace(/^SANT[ÉE] QU[ÉE]BEC\s*[-–]?\s*/i, "");
    return rest ? `Santé Québec – ${titleWords(rest)}` : "Santé Québec";
  }
  return titleWords(s);
}

function titleWords(s: string): string {
  const small = new Set(["de", "du", "des", "la", "le", "les", "et", "en", "sur", "au", "aux", "d", "l"]);
  return s
    .toLowerCase()
    .split(/(\s+|-|')/)
    .map((w, i) => {
      const up = w.toUpperCase();
      if (ACRONYMS.has(up)) return up;
      if (i > 0 && small.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join("")
    .replace(/\bMcgill\b/g, "McGill");
}

interface CsvRow {
  etab: string;
  occupancy: number | null;
}

async function fetchCsv(): Promise<Map<string, CsvRow>> {
  const res = await fetch(CSV, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for CSV`);
  const buf = Buffer.from(await res.arrayBuffer());
  // The file is served as Windows-1252, but tolerate UTF-8 too.
  let text = buf.toString("utf8");
  if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  const header = lines[0].split(",");
  const col = (name: string) => header.findIndex((h) => h.startsWith(name));
  const iEtab = col("Nom_etablissement");
  const iInst = col("Nom_installation");
  const iFunc = col("Nombre_de_civieres_fonctionnelles");
  const iOcc = col("Nombre_de_civieres_occupees");
  const map = new Map<string, CsvRow>();
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const inst = c[iInst];
    if (!inst || /Total r/i.test(inst)) continue;
    const func = parseInt(c[iFunc], 10);
    const occ = parseInt(c[iOcc], 10);
    map.set(norm(inst), {
      etab: c[iEtab] ?? "",
      occupancy: func > 0 && Number.isFinite(occ) ? Math.round((occ / func) * 100) : null,
    });
  }
  return map;
}

function hm(text: string): number | null {
  const m = text.match(/(\d{1,2})\s*h\s*(\d{2})/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

export async function scrapeQuebec(): Promise<SourceResult> {
  let csv = new Map<string, CsvRow>();
  const errors: string[] = [];
  try {
    csv = await fetchCsv();
  } catch (err) {
    errors.push(`MSSS CSV: ${err instanceof Error ? err.message : String(err)}`);
  }

  const sites: Site[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    // Québec.ca's CDN intermittently answers a results page with an empty
    // body for some networks; retry (alternating URL encodings) before giving up.
    const variants = page === 1 ? [PAGE] : [`${PAGE}?tx_solr%5Bpage%5D=${page}`, `${PAGE}?tx_solr[page]=${page}`];
    let $ = cheerio.load("");
    let elements = $(".hospital_element");
    for (let attempt = 0; attempt < 4 && elements.length === 0; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 2000 * attempt));
      const base = variants[attempt % variants.length];
      const html = await fetchText(attempt > 1 ? `${base}${base.includes("?") ? "&" : "?"}_r=${Date.now()}` : base).catch(() => "");
      $ = cheerio.load(html);
      elements = $(".hospital_element");
      if (elements.length === 0) console.log(`    Québec.ca page ${page} attempt ${attempt + 1}: no cards (${html.length} bytes)`);
    }
    if (elements.length === 0) {
      if (page > 1) errors.push(`Québec.ca page ${page} returned no results after retries`);
      break;
    }
    let added = 0;
    elements.each((_, el) => {
      const name = $(el).find(".title .font-weight-bold").first().text().replace(/\s+/g, " ").trim();
      if (!name || seen.has(name) || /^Ensemble du Qu[ée]bec$/i.test(name)) return;
      seen.add(name);
      added++;
      const adresseLines = ($(el).find(".adresse").html() ?? "")
        .split(/<br\s*\/?>/i)
        .map((l) => cheerio.load(l).text().replace(/\s+/g, " ").trim())
        .filter(Boolean);
      const street = adresseLines[0] ?? "";
      const region = adresseLines[1] ?? "";
      const parts = street.split(",").map((p) => p.trim());
      const postal = street.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/)?.[0] ?? null;
      const city = parts.length >= 3 ? parts[parts.length - 2] : null;

      const values: Record<string, string> = {};
      $(el)
        .find("li.hopital-item")
        .each((__, li) => {
          const label = $(li).find("div").last().clone().children("span").remove().end().text().replace(/\s+/g, " ").trim();
          const value = $(li).find("span.font-weight-bold").text().replace(/\s+/g, " ").trim();
          values[label] = value;
        });
      const find = (re: RegExp) => Object.entries(values).find(([k]) => re.test(k))?.[1] ?? "";
      const wait = hm(find(/Temps d.attente estim/i));
      const waitingTxt = find(/attendent de voir un m/i);
      const totalTxt = find(/Nombre total de personnes/i);
      const occTxt = find(/Taux d.occupation/i);
      const row = csv.get(norm(name));
      const authorityName = row?.etab ? prettyEstablishment(row.etab) : `Santé Québec – ${region || "Québec"}`;
      sites.push({
        name,
        type: "ED",
        city,
        province: "QC",
        authority: {
          slug: authorityName
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
          name: authorityName,
          url: PAGE,
        },
        metric: "est_wait_nonpriority",
        sourceUrl: PAGE,
        website: $(el).find(".lien-fiche-sante a").attr("href") ?? null,
        address: street || null,
        postalCode: postal,
        reading: {
          waitMinutes: wait,
          patientsWaiting: /^\d+$/.test(waitingTxt) ? parseInt(waitingTxt, 10) : null,
          totalPatients: /^\d+$/.test(totalTxt) ? parseInt(totalTxt, 10) : null,
          occupancyPct: row?.occupancy ?? (/(\d+)\s*%/.test(occTxt) ? parseInt(occTxt, 10) : null),
        },
      });
    });
    console.log(`    Québec.ca page ${page}: ${elements.length} cards, ${added} new`);
    if (added === 0) break;
    await new Promise((r) => setTimeout(r, 400)); // be polite between pages
  }
  const result = storeSites("Québec.ca + MSSS open data", sites);
  result.errors.unshift(...errors);
  return result;
}
