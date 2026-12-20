/**
 * Build the hospital directory: every emergency department / urgent care
 * centre we can list from authoritative open data, with coordinates.
 *
 *   npm run build-hospitals
 *
 * Writes src/lib/seed/hospital-directory.json, which the scraper seeds into
 * the database after the live sources run (see src/lib/scrapers/index.ts).
 * Re-run when the source datasets change; review the printed summary.
 *
 * Sources (all downloaded with plain requests):
 *  - McGaughey & Peters (2024), "Estimated Travel Times to Canadian 24-hr
 *    Emergency Departments": 24-hour ED list with verified coordinates,
 *    derived from ODHF and checked against provincial/hospital websites
 *    (January 2023). Released into the public domain by the authors.
 *  - Statistics Canada, Open Database of Healthcare Facilities v1.1
 *    (Open Government Licence – Canada): hospital coordinates, used only to
 *    add coordinates and territorial hospitals.
 *  - BC Data Catalogue: "Emergency Rooms in BC", "Hospitals in BC" and
 *    "Urgent and Primary Care Centres" (Open Government Licence – BC).
 *  - Ontario Data Catalogue: "General hospital locations"
 *    (Open Government Licence – Ontario): current site names and corporations.
 *  - Manitoba Regional Health Authorities boundaries (OpenMB Information and
 *    Data Use Licence): which RHA each Manitoba hospital is in.
 *  - The hand-made list in src/lib/seed/no-live.ts.
 *
 * Quebec and New Brunswick are listed from their live sources (Québec.ca and
 * the NB visit-duration service), so the directory only supplies coordinates
 * for them (create: false).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NO_LIVE_SITES } from "../src/lib/seed/no-live";
import { findMatch, normText, km } from "../src/lib/hospital-match";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const URLS = {
  ed24: "https://raw.githubusercontent.com/tomoko-mcgaughey/Travel-Times-Canada/HEAD/ER_LOCATIONS_20230126_Geocoded.csv",
  odhf: "https://www150.statcan.gc.ca/n1/en/pub/13-26-0001/2020001/ODHF_v1.1.zip",
  bcEr: "https://catalogue.data.gov.bc.ca/dataset/88e982b2-0799-4e17-b000-9961ea05b0f0/resource/4b834874-089f-4512-b001-8534e597a1b6/download/hlbc_emergencyrooms.csv",
  bcHosp: "https://catalogue.data.gov.bc.ca/dataset/383eaf98-afd7-436a-9556-67ecf14f64a7/resource/5ff82cf4-0448-4063-804a-7321f0f2b4c6/download/hlbc_hospitals.csv",
  bcUpcc: "https://catalogue.data.gov.bc.ca/dataset/615546e0-2cff-4c6d-9ba6-097d57527f53/resource/5c9498df-5f51-486b-a629-312fe20a2a79/download/hlbc_urgentandprimarycarecentres.csv",
  onHosp: "https://data.ontario.ca/dataset/10c5ed66-95d1-48c0-b0e0-25920e54b8e8/resource/f47061f1-905b-484d-a2f0-26fae7ab9cba/download/general_hospital_locations_english.csv",
  mbRha: "https://services.arcgis.com/mMUesHYPkXjaFGfS/arcgis/rest/services/Manitoba_Regional_Health_Authorities/FeatureServer/0/query",
};

export const DIRECTORY_SOURCES = [
  {
    key: "ed24",
    name: "McGaughey & Peters (2024), Estimated Travel Times to Canadian 24-hr Emergency Departments (Scientific Data 11:853)",
    url: "https://github.com/tomoko-mcgaughey/Travel-Times-Canada",
    licence: "Public domain (dedicated by the authors)",
  },
  {
    key: "odhf",
    name: "Statistics Canada, The Open Database of Healthcare Facilities (ODHF) v1.1",
    url: "https://www.statcan.gc.ca/en/lode/databases/odhf",
    licence: "Open Government Licence – Canada",
  },
  {
    key: "bc",
    name: "BC Data Catalogue: Emergency Rooms in BC; Hospitals in BC; Urgent and Primary Care Centres (HealthLink BC)",
    url: "https://catalogue.data.gov.bc.ca/dataset/emergency-rooms-in-bc",
    licence: "Open Government Licence – British Columbia",
  },
  {
    key: "on",
    name: "Ontario Data Catalogue: General hospital locations",
    url: "https://data.ontario.ca/dataset/general-hospital-locations",
    licence: "Open Government Licence – Ontario",
  },
  {
    key: "mb",
    name: "Manitoba Regional Health Authorities (boundaries)",
    url: "https://geoportal.gov.mb.ca/datasets/manitoba::manitoba-regional-health-authorities",
    licence: "OpenMB Information and Data Use Licence",
  },
];

type Auth = { slug: string; name: string; url: string };
export interface DirectoryEntry {
  name: string;
  city: string | null;
  province: string;
  type: "ED" | "UCC";
  authority: Auth | null;
  lat: number | null;
  lng: number | null;
  address: string | null;
  postalCode: string | null;
  website: string | null;
  openingHours: string | null;
  source: string;
  /** false: only lends coordinates to a matching department from another source */
  create: boolean;
}

// ------------------------------------------------------------------ helpers
async function get(url: string): Promise<Buffer> {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Minimal RFC 4180 CSV parser. */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows;
  return body
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const SMALL = new Set(["and", "of", "the", "de", "du", "des", "la", "le", "les", "et", "on", "at"]);
const KEEP_UPPER = new Set(["QEII", "IWK", "UPCC", "BC", "NW", "NE", "SW", "SE", "II", "III"]);
function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w, i) => {
      if (KEEP_UPPER.has(w.toUpperCase())) return w.toUpperCase();
      if (i > 0 && SMALL.has(w)) return w;
      return w.replace(/(^|[-/(.'])(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase()).replace(/'S\b/g, "'s");
    })
    .join(" ")
    .replace(/\bMc(\p{L})/gu, (_m, c: string) => `Mc${c.toUpperCase()}`)
    .replace(/\bSt\b(?!\.)/g, "St.")
    .replace(/\bDr\b(?!\.)/g, "Dr.");
}

const postal = (s: string | null | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "") || null;
const fmtPostal = (s: string | null) => (s && s.length === 6 ? `${s.slice(0, 3)} ${s.slice(3)}` : s);
const num = (s: string | undefined) => (s && Number.isFinite(parseFloat(s)) ? parseFloat(s) : null);

// ------------------------------------------------------------------ authorities
const A = (slug: string, name: string, url: string): Auth => ({ slug, name, url });
const PROV_AUTH: Record<string, Auth> = {
  AB: A("alberta-health-services", "Alberta Health Services", "https://www.albertahealthservices.ca/"),
  SK: A("saskatchewan-health-authority", "Saskatchewan Health Authority", "https://www.saskhealthauthority.ca/"),
  NS: A("nova-scotia-health", "Nova Scotia Health", "https://www.nshealth.ca/"),
  NL: A("nl-health-services", "NL Health Services", "https://www.nlhealthservices.ca/"),
  PE: A("health-pei", "Health PEI", "https://www.princeedwardisland.ca/en/topic/health-pei"),
  YT: A("yukon-hospitals", "Yukon Hospitals", "https://yukonhospitals.ca/"),
  NT: A("nthssa", "Northwest Territories Health and Social Services Authority", "https://www.nthssa.ca/"),
  NU: A("nunavut-health", "Government of Nunavut, Department of Health", "https://www.gov.nu.ca/en/health"),
};
const MB_AUTH: Record<string, Auth> = {
  "01": A("winnipeg-regional-health-authority", "Winnipeg Regional Health Authority", "https://wrha.mb.ca/"),
  "02": A("prairie-mountain-health", "Prairie Mountain Health", "https://prairiemountainhealth.ca/"),
  "03": A("interlake-eastern-rha", "Interlake-Eastern Regional Health Authority", "https://www.ierha.ca/"),
  "04": A("northern-health-region", "Northern Health Region", "https://northernhealthregion.com/"),
  "05": A("southern-health-sante-sud", "Southern Health-Santé Sud", "https://www.southernhealth.ca/"),
};
function bcAuth(org: string): Auth {
  if (/fraser/i.test(org)) return A("fraser-health", "Fraser Health", "https://www.fraserhealth.ca/");
  if (/interior/i.test(org)) return A("interior-health", "Interior Health", "https://www.interiorhealth.ca/");
  if (/island/i.test(org)) return A("island-health", "Island Health", "https://www.islandhealth.ca/");
  if (/northern/i.test(org)) return A("northern-health", "Northern Health", "https://www.northernhealth.ca/");
  if (/providence/i.test(org)) return A("providence-health-care", "Providence Health Care", "https://www.providencehealthcare.org/");
  if (/children|phsa|provincial/i.test(org))
    return A("provincial-health-services-authority", "Provincial Health Services Authority", "https://www.phsa.ca/");
  return A("vancouver-coastal-health", "Vancouver Coastal Health", "https://www.vch.ca/");
}
const slug = (s: string) => normText(s).replace(/\s+/g, "-");

// ------------------------------------------------------------------ ED24 cleanup
/** Entries in the 2023 list that are not emergency departments (psychiatric, long-term care, nursing stations). */
const ED24_EXCLUDE = [
  /^WATERFORD HOSPITAL$/,
  /^SASKATCHEWAN HOSPITAL/,
  /^GRANDE PRAIRIE CARE CENTRE$/,
  /NURSING STATION/,
  /LAWSON HEALTH/,
  /^MISERICORDIA HEALTH CENTRE$/, // Winnipeg: no ED or urgent care since 2019
];
const ED24_FIX: [RegExp, string][] = [
  [/\bGENERAK\b/, "GENERAL"],
  [/\bLABRABOR\b/, "LABRADOR"],
  [/\bDRUMMHELLER\b/, "DRUMHELLER"],
  [/^ALBERTA HEALTH SVCS\s+/, "BANFF "],
  [/\s+ROBIE STREET ENTRANCE$/, ""],
];
const PROV_CODE: Record<string, string> = {
  Alberta: "AB",
  "British Columbia": "BC",
  Manitoba: "MB",
  "New Brunswick": "NB",
  "Newfoundland and Labrador": "NL",
  "Nova Scotia": "NS",
  Ontario: "ON",
  "Prince Edward Island": "PE",
  Quebec: "QC",
  Saskatchewan: "SK",
};

async function main() {
  const work = path.join(tmpdir(), "erwaittimes-build-hospitals");
  mkdirSync(work, { recursive: true });
  const entries: DirectoryEntry[] = [];

  // ---- ED24
  const ed24 = parseCsv((await get(URLS.ed24)).toString("utf8"));
  // ---- ODHF
  const zipPath = path.join(work, "odhf.zip");
  if (!existsSync(zipPath)) writeFileSync(zipPath, await get(URLS.odhf));
  const odhfBuf = execFileSync("unzip", ["-p", zipPath, "ODHF_v1.1/odhf_v1.1.csv"], { maxBuffer: 64 * 1024 * 1024 });
  let odhfCsv = odhfBuf.toString("utf8");
  if (odhfCsv.includes("\uFFFD")) odhfCsv = odhfBuf.toString("latin1");
  const odhf = parseCsv(odhfCsv).filter((r) => r.odhf_facility_type === "Hospitals" && r.latitude && r.longitude);
  // ---- BC
  const bcEr = parseCsv((await get(URLS.bcEr)).toString("utf8"));
  const bcHosp = parseCsv((await get(URLS.bcHosp)).toString("utf8"));
  const bcUpcc = parseCsv((await get(URLS.bcUpcc)).toString("utf8"));
  // ---- Ontario
  const onHosp = parseCsv((await get(URLS.onHosp)).toString("utf8"));

  // ============ AB, SK, MB, ON, NS, NL, PE (create) + QC, NB (coords only) from ED24
  for (const r of ed24) {
    const prov = PROV_CODE[r.Region.trim()];
    if (!prov || prov === "BC") continue;
    let raw = r.USER_NAME.toUpperCase().trim();
    if (ED24_EXCLUDE.some((re) => re.test(raw))) continue;
    for (const [re, rep] of ED24_FIX) raw = raw.replace(re, rep);
    const lat = num(r.Y);
    const lng = num(r.X);
    const pc = postal(r.USER_POST_CODE);
    let name = titleCase(raw);
    let authority: Auth | null = PROV_AUTH[prov] ?? null;
    let city = titleCase(r.USER_CITY.replace(/\s*\(PART\)\s*$/i, ""));

    if (prov === "ON") {
      // Current site name + corporation from the Ontario list, by postal code, then by name in the same city.
      type OnSite = { "Hospital Site": string; Corporation: string; City: string; name: string; city: string; pc: string | null };
      const bySite: OnSite[] = onHosp.map((h) => ({
        "Hospital Site": h["Hospital Site"],
        Corporation: h.Corporation,
        City: h.City,
        name: h["Hospital Site"],
        city: h.City,
        pc: postal(h.Address.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/i)?.[0]),
      }));
      const hit =
        bySite.filter((h) => h.pc && h.pc === pc).length === 1
          ? bySite.find((h) => h.pc === pc)!
          : findMatch({ name, city }, bySite);
      if (hit) {
        name = hit["Hospital Site"];
        // Generic site names ("General Site", "Civic Campus") need the corporation.
        const corpWord = normText(hit.Corporation).split(" ")[0];
        const bare = normText(name).split(" ").filter((t) => t !== "site" && t !== "campus");
        if (/\b(site|campus)\b/i.test(name) && (!normText(name).includes(corpWord) || bare.length <= 1))
          name = `${hit.Corporation} – ${name}`;
        city = hit.City;
        authority = A(slug(hit.Corporation), hit.Corporation, "");
      } else {
        authority = A(slug(name), name, "");
      }
    }
    entries.push({
      name,
      city,
      province: prov,
      type: "ED",
      authority,
      lat,
      lng,
      address: r.USER_ADDRESS ? titleCase(r.USER_ADDRESS) : null,
      postalCode: fmtPostal(pc),
      website: authority?.url || null,
      openingHours: "24 hours a day, 7 days a week",
      source: "ed24",
      create: prov !== "QC" && prov !== "NB",
    });
  }

  // ============ Manitoba RHA by point-in-polygon (one polite query per hospital)
  for (const e of entries.filter((x) => x.province === "MB" && x.lat != null)) {
    const q = `${URLS.mbRha}?geometry=${e.lng},${e.lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=RHACODE&returnGeometry=false&f=json`;
    const d = JSON.parse((await get(q)).toString("utf8")) as { features: { attributes: { RHACODE: string } }[] };
    const code = /churchill/i.test(e.city ?? "") ? "01" : d.features[0]?.attributes.RHACODE;
    e.authority = MB_AUTH[code] ?? null;
    e.website = e.authority?.url ?? null;
    await new Promise((r) => setTimeout(r, 150));
  }

  // ============ BC: Emergency Rooms in BC (includes part-time EDs) + UPCCs
  const bcAddr = (x: Record<string, string>) =>
    normText(`${x.STREET_NUMBER} ${x.STREET_NAME} ${x.STREET_TYPE} ${x.STREET_DIRECTION}`);
  for (const r of bcEr) {
    if (/pediatric emergency/i.test(r.SV_NAME)) continue; // same site as the main ED
    const lat = num(r.LATITUDE);
    const lng = num(r.LONGITUDE);
    let hosp = bcHosp.find((h) => bcAddr(h) === bcAddr(r) && h.CITY === r.CITY);
    if (!hosp && lat != null && lng != null)
      hosp = bcHosp.find((h) => num(h.LATITUDE) != null && km(lat, lng, num(h.LATITUDE)!, num(h.LONGITUDE)!) < 0.15);
    let name = hosp?.SV_NAME ?? `Emergency services, ${r.CITY}`;
    if (/^Vancouver General Hospital/.test(name)) name = "Vancouver General Hospital";
    if (/^BC Children/.test(r.RG_NAME)) name = "BC Children's Hospital";
    const hours = r.HOURS || null;
    entries.push({
      name,
      city: r.CITY,
      province: "BC",
      type: "ED",
      authority: bcAuth(r.RG_NAME),
      lat,
      lng,
      address: `${r.STREET_NUMBER} ${r.STREET_NAME}`.trim() || null,
      postalCode: r.POSTAL_CODE || null,
      website: r.WEBSITE || null,
      openingHours: hours,
      source: "bc",
      create: true,
    });
  }
  for (const r of bcUpcc) {
    entries.push({
      name: r.SV_NAME,
      city: r.CITY,
      province: "BC",
      type: "UCC",
      authority: bcAuth(r.RG_NAME),
      lat: num(r.LATITUDE),
      lng: num(r.LONGITUDE),
      address: `${r.STREET_NUMBER} ${r.STREET_NAME}`.trim() || null,
      postalCode: r.POSTAL_CODE || null,
      website: r.WEBSITE || null,
      openingHours: r.HOURS || null,
      source: "bc",
      create: true,
    });
  }

  // ============ Hand-made seed list (part-time EDs, children's EDs, territories): add coordinates by matching
  const pool = [...entries];
  const odhfEntries: DirectoryEntry[] = odhf.map((r) => ({
    name: titleCase(r.facility_name),
    city: titleCase(r.city),
    province: r.province.toUpperCase(),
    type: "ED",
    authority: null,
    lat: num(r.latitude),
    lng: num(r.longitude),
    address: null,
    postalCode: fmtPostal(postal(r.postal_code)),
    website: null,
    openingHours: null,
    source: "odhf",
    create: false,
  }));
  // Seed names that open data spells too differently for the matcher.
  const SEED_ALIAS: Record<string, string> = {
    "Centenary Hospital": "Scarborough Health Network – Centenary Site",
    "Birchmount Hospital": "Scarborough Health Network – Birchmount Site",
    "Victoria Hospital|London": "London Health Sciences Centre",
    "University Hospital|London": "London Health Sciences Centre - University Hospital",
    "Health Sciences North": "Ramsey Lake Health Centre",
    "Windsor Regional Hospital – Metropolitan Campus": "Windsor Regional Hospital – Metropolitan Campus",
    "Marotta Family Hospital": "Marotta Family Hospital",
    "Aberdeen Hospital": "Aberdeen Hospital - New Glasgow",
    "Colchester East Hants Health Centre": "Colchester Regional Hospital",
    "Health Sciences Centre": "The General Hospital (Health Sciences Centre)",
    "Selkirk Regional Health Centre": "Selkirk & District General Hospital",
  };
  for (const s of NO_LIVE_SITES) {
    const same = (e: DirectoryEntry) => e.province === s.province;
    const alias = SEED_ALIAS[`${s.name}|${s.city}`] ?? SEED_ALIAS[s.name];
    const dup =
      (alias && pool.find((e) => same(e) && e.create && normText(e.name) === normText(alias))) ||
      findMatch({ name: s.name, city: s.city, type: s.type }, pool.filter(same));
    if (alias && !dup) console.log(`  ! alias target not found: ${alias}`);
    if (dup) {
      // Prefer the hand-checked name/authority; keep the open-data coordinates.
      if (dup.create) {
        dup.name = s.name;
        dup.authority = s.authority;
        dup.website = dup.website ?? s.website ?? null;
        continue;
      }
    }
    const geo = dup ?? findMatch({ name: s.name, city: s.city }, odhfEntries.filter(same));
    if (!dup) console.log(`  seed only: ${s.province} ${s.name} (${s.city})${geo ? " [coords from ODHF]" : " [no coords]"}`);
    entries.push({
      name: s.name,
      city: s.city,
      province: s.province,
      type: s.type,
      authority: s.authority,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      address: null,
      postalCode: geo?.postalCode ?? null,
      website: s.website ?? s.authority.url,
      openingHours: null,
      source: geo ? `seed+${geo.source}` : "seed",
      create: true,
    });
  }

  // ============ Territories: every ODHF hospital (all provide emergency care)
  for (const e of odhfEntries.filter((x) => ["YT", "NT", "NU"].includes(x.province))) {
    if (findMatch(e, entries.filter((x) => x.province === e.province))) continue;
    if (/psychiatr|long term|continuing/i.test(e.name)) continue;
    entries.push({ ...e, authority: PROV_AUTH[e.province], website: PROV_AUTH[e.province].url, create: true });
  }

  // ============ ODHF as coordinate donors for everything else (QC, live sources without coordinates)
  for (const e of odhfEntries) {
    if (["YT", "NT", "NU"].includes(e.province)) continue;
    if (findMatch(e, entries.filter((x) => x.province === e.province && x.lat != null))) continue;
    entries.push(e);
  }

  // ---- tidy display names
  const tidy = (n: string) =>
    n
      .replace(/\s*\(The\)\s*$/i, "")
      .replace(/ And /g, " and ")
      .replace(/ Of /g, " of ")
      .replace(/\s{2,}/g, " ")
      .trim();
  for (const e of entries) {
    e.name = tidy(e.name);
    if (e.authority) e.authority.name = tidy(e.authority.name);
  }

  // ---- de-duplicate created entries within a province
  const out: DirectoryEntry[] = [];
  for (const e of entries) {
    if (e.create) {
      const d = findMatch(e, out.filter((x) => x.create && x.province === e.province));
      if (d) {
        console.log(`  dup: ${e.name} (${e.city}) ~ ${d.name} (${d.city})`);
        continue;
      }
    }
    out.push(e);
  }

  const file = path.join(process.cwd(), "src/lib/seed/hospital-directory.json");
  writeFileSync(
    file,
    JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), sources: DIRECTORY_SOURCES, entries: out }, null, 1) + "\n"
  );
  const by: Record<string, { create: number; coords: number; donors: number }> = {};
  for (const e of out) {
    const b = (by[e.province] ??= { create: 0, coords: 0, donors: 0 });
    if (e.create) {
      b.create++;
      if (e.lat != null) b.coords++;
    } else b.donors++;
  }
  console.log(`Wrote ${out.length} entries to ${path.relative(process.cwd(), file)}`);
  for (const [p, b] of Object.entries(by).sort()) console.log(`  ${p}: ${b.create} listed (${b.coords} with coordinates), ${b.donors} coordinate donors`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
