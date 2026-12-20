/**
 * Fuzzy matching of emergency-department names across sources (live feeds,
 * the open-data directory, the hand-made seed list). Deliberately
 * conservative: a match needs the same province plus the same city with
 * strongly overlapping distinctive name words, or coordinates within a few
 * hundred metres, or an identical distinctive name that is unique in the
 * province.
 */

const STOP = new Set(
  (
    "hospital hospitals hopital hosp centre center ctr health healthcare sante care de du des la le les l d the of and et " +
    "site campus inc corporation corp services service svcs svc alberta ahs regional reg gen district memorial mem " +
    "community medical emergency department urgence a au aux in hc sciences science centres pavilion hospitalier urgent primary"
  ).split(" ")
);

export function normText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/&/g, " and ")
    .replace(/\b([ldjnmst])['’](?=[a-z])/g, "$1 ") // French elision: l'hôpital → l hopital
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((t) => (t === "st" ? "saint" : t === "ste" ? "sainte" : t === "mt" ? "mount" : t))
    .join(" ");
}

export function nameTokens(name: string): Set<string> {
  const all = normText(name).split(" ").filter(Boolean);
  const distinctive = all.filter((t) => !STOP.has(t));
  return new Set(distinctive.length ? distinctive : all);
}

const CITY_ALIASES: Record<string, string> = {
  saintcatherines: "saintcatharines", // typo in one source
  greatersudbury: "sudbury",
  saultsaintemarie: "saultsaintemarie",
  saultstemarie: "saultsaintemarie",
};
export function cityKey(city: string | null | undefined): string {
  if (!city) return "";
  const k = normText(city).replace(/\s+/g, "");
  return CITY_ALIASES[k] ?? k;
}

export function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export interface Matchable {
  name: string;
  city: string | null;
  type?: string | null;
  lat?: number | null;
  lng?: number | null;
}

function overlap(a: Set<string>, b: Set<string>): { jaccard: number; contained: boolean; equal: boolean } {
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return {
    jaccard: union ? inter / union : 0,
    // Containment only counts when the smaller name has 2+ distinctive words
    // ("Surrey" must not swallow "Surrey-Newton").
    contained: inter > 0 && inter === Math.min(a.size, b.size) && (Math.min(a.size, b.size) >= 2 || a.size === b.size),
    equal: inter === a.size && inter === b.size,
  };
}

/**
 * Pairs the matcher cannot infer: renamed sites and source-specific labels.
 * Each pair is [live-source name, open-data name]. Checked before fuzzy rules.
 */
const ALIASES: [string, string][] = [
  ["Antigonish Memorial Regional Hospital", "St. Martha's Regional Hospital"],
  ["Halifax Infirmary (QEII Health Sciences Centre)", "QEII Health Sciences Centre"],
  ["Sunnybrook Health Sciences Centre", "Sunnybrook Health Sciences Centre – Bayview Campus"],
  ["Welland Site", "Niagara Health Welland Site"],
  ["Greater Niagara General Site", "Niagara Health Niagara Falls Site"],
  ["WRHN Midtown", "Grand River Hospital"],
  ["WRHN Queen's Blvd", "Queen’s Boulevard"],
  ["Windsor Regional Hospital – Ouellette Campus", "Windsor Regional Hospital – Ouellete Campus"],
  ["McMaster Children's Hospital", "McMaster University Medical Centre"],
  ["Grace Hospital", "Grace General Hospital"],
  ["Health Sciences Centre (Adult)", "Health Sciences Centre"],
  ["Hôpital Charles-Le Moyne", "Hôpital Charles Lemoyne"],
  ["Hôpital de Verdun", "Verdun Hosital"],
  ["Centre hospitalier de St.Mary", "St.-Mary's Hospital Center"],
  ["CHU Sainte-Justine", "Centre Hospitalier Universitaire Sainte-Justine"],
  ["CHUS - Hôpital Fleurimont", "Centre Hospitalier Universitaire de Sherbrooke - Hôpital Fleurimont"],
];
const ALIAS_KEY = new Map<string, string>();
for (const [a, b] of ALIASES) {
  ALIAS_KEY.set(normText(a), normText(a));
  ALIAS_KEY.set(normText(b), normText(a));
}

/** Best candidate for `x` among `candidates` (all already in the same province), or null. */
export function findMatch<T extends Matchable>(x: Matchable, candidates: T[]): T | null {
  const xa = ALIAS_KEY.get(normText(x.name));
  if (xa) {
    const hit = candidates.find(
      (c) => c.name !== x.name && ALIAS_KEY.get(normText(c.name)) === xa && (!x.city || !c.city || cityKey(x.city) === cityKey(c.city))
    );
    if (hit) return hit;
  }
  const xt = nameTokens(x.name);
  const xc = cityKey(x.city);
  let best: { c: T; score: number } | null = null;
  const equalNames: T[] = [];
  for (const c of candidates) {
    if (x.type && c.type && x.type !== c.type) continue;
    const o = overlap(xt, nameTokens(c.name));
    const sameCity = !!xc && xc === cityKey(c.city);
    const near =
      x.lat != null && x.lng != null && c.lat != null && c.lng != null ? km(x.lat, x.lng, c.lat, c.lng) : null;
    let score = 0;
    if (near !== null && near <= 0.3 && (o.contained || o.jaccard > 0.5 || (sameCity && o.jaccard > 0))) score = 3 + o.jaccard;
    else if (sameCity && (o.contained || o.jaccard >= 0.6)) score = 2 + o.jaccard;
    else if (near !== null && near <= 1.5 && o.contained) score = 1.5 + o.jaccard;
    if (o.equal) equalNames.push(c);
    if (score > 0 && (!best || score > best.score)) best = { c, score };
  }
  if (best) return best.c;
  // Different city spelling (e.g. Chicoutimi vs Saguenay): only if the
  // distinctive name is identical and unique among candidates.
  if (equalNames.length === 1 && [...xt].some((t) => t.length > 3)) {
    const c = equalNames[0];
    if (x.lat != null && c.lat != null && km(x.lat, x.lng!, c.lat, c.lng!) > 30) return null;
    return c;
  }
  return null;
}
