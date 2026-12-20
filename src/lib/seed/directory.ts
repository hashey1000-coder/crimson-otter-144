import directory from "./hospital-directory.json";
import { getDb } from "../db";
import { cityKey, findMatch } from "../hospital-match";
import { provinceByCode } from "../provinces";
import { storeSites, type Site, type SourceResult } from "../scrapers/canada/common";

/**
 * The open-data hospital directory (built by `npm run build-hospitals`).
 * Run AFTER the live sources so that live departments keep their own names
 * and the directory only adds departments we have no live source for, plus
 * coordinates where a live source publishes none.
 */
interface Entry {
  name: string;
  city: string | null;
  province: string;
  type: "ED" | "UCC";
  authority: { slug: string; name: string; url: string } | null;
  lat: number | null;
  lng: number | null;
  address: string | null;
  postalCode: string | null;
  website: string | null;
  openingHours: string | null;
  source: string;
  create: boolean;
}

const ENTRIES = (directory as { entries: Entry[] }).entries;

export function seedDirectory(): SourceResult {
  const sites: Site[] = ENTRIES.filter((e) => e.create && e.authority).map((e) => ({
    name: e.name,
    type: e.type,
    city: e.city,
    province: e.province,
    authority: { ...e.authority!, url: e.authority!.url || e.website || "" },
    metric: "none",
    sourceUrl: null,
    website: e.website,
    address: e.address,
    postalCode: e.postalCode,
    lat: e.lat,
    lng: e.lng,
    openingHours: e.openingHours,
  }));
  const result = storeSites("Hospital directory (open data)", sites);

  // Coordinates for departments whose source publishes none (Quebec, Winnipeg, ...).
  const db = getDb();
  const update = db.prepare(
    "UPDATE hospitals SET lat = ?, lng = ?, postcode = COALESCE(postcode, ?) WHERE id = ? AND lat IS NULL"
  );
  let filled = 0;
  for (const code of new Set(ENTRIES.map((e) => e.province))) {
    const prov = provinceByCode(code);
    if (!prov) continue;
    const donors = ENTRIES.filter((e) => e.province === code && e.lat != null);
    const all = db.prepare("SELECT id, name, city, lat FROM hospitals WHERE region = ?").all(prov.name) as {
      id: string;
      name: string;
      city: string | null;
      lat: number | null;
    }[];
    for (const r of all.filter((x) => x.lat == null)) {
      // Donors carry no reliable ED/UCC type, so match on name/city only.
      let d = findMatch({ name: r.name, city: r.city }, donors);
      if (!d && r.city) {
        // A town with exactly one department here and exactly one 24-hour ED
        // in the ED list: they are the same place (common in Quebec, where
        // official and open-data names differ a lot).
        const ck = cityKey(r.city);
        const here = all.filter((x) => cityKey(x.city) === ck);
        const eds = donors.filter((e) => e.source === "ed24" && cityKey(e.city) === ck);
        if (here.length === 1 && eds.length === 1) d = eds[0];
      }
      if (d) {
        update.run(d.lat, d.lng, d.postalCode, r.id);
        filled++;
      }
    }
  }
  return { ...result, source: `${result.source}; coordinates added to ${filled}` };
}
