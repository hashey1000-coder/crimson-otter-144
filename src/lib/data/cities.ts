import { getAllHospitalsWithWaits, type HospitalWithWait } from "./hospitals";
import { haversineDistance, slugify } from "../utils";
import { provinceByName, type Province } from "../provinces";

/** How far around a city centre we look for departments. */
export const CITY_RADIUS_KM = 25;
/** Most departments listed (the city's own always show). */
const MAX_UNITS = 14;

// English display names where the source uses the French form of a name
// that has a common distinct English one.
const DISPLAY: Record<string, string> = {
  "Québec|Quebec": "Quebec City",
};

export interface City {
  /** Name as stored on hospitals.city */
  key: string;
  name: string;
  slug: string;
  region: string;
  province: Province | undefined;
  lat: number;
  lng: number;
  /** Departments whose own city is this one */
  ownCount: number;
}

export interface CityUnit extends HospitalWithWait {
  km: number;
  inCity: boolean;
}

export function isChildrens(h: { name: string }): boolean {
  return /children|enfants|janeway|sainte-justine|pédiatr|pediatr/i.test(h.name);
}

let cache: City[] | null = null;

/**
 * Cities with a page: two or more departments of their own, or at least one
 * department publishing a live figure within CITY_RADIUS_KM. Single-hospital
 * villages with nothing published nearby are left to their hospital page.
 */
export function getCities(): City[] {
  if (cache) return cache;
  const all = getAllHospitalsWithWaits().filter((h) => h.lat !== null && h.lng !== null && h.city && h.region);
  const byCity = new Map<string, HospitalWithWait[]>();
  for (const h of all) {
    const k = `${h.city}|${h.region}`;
    const list = byCity.get(k) ?? [];
    list.push(h);
    byCity.set(k, list);
  }
  const cities: City[] = [];
  for (const [k, hs] of byCity) {
    const lat = hs.reduce((s, h) => s + h.lat!, 0) / hs.length;
    const lng = hs.reduce((s, h) => s + h.lng!, 0) / hs.length;
    const liveNear = all.some((h) => h.metric !== "none" && haversineDistance(lat, lng, h.lat!, h.lng!) <= CITY_RADIUS_KM);
    if (hs.length < 2 && !liveNear) continue;
    const [key, region] = k.split("|");
    const name = DISPLAY[k] ?? key;
    cities.push({ key, name, slug: slugify(name), region, province: provinceByName(region), lat, lng, ownCount: hs.length });
  }
  // Same name in two provinces: add the province code to both slugs.
  const seen = new Map<string, number>();
  for (const c of cities) seen.set(c.slug, (seen.get(c.slug) ?? 0) + 1);
  for (const c of cities) if ((seen.get(c.slug) ?? 0) > 1) c.slug = `${c.slug}-${(c.province?.code ?? "ca").toLowerCase()}`;
  cache = cities.sort((a, b) => a.name.localeCompare(b.name, "en-CA"));
  return cache;
}

export function getCityBySlug(slug: string): City | null {
  return getCities().find((c) => c.slug === slug) ?? null;
}

/** The city page for a hospital's own city, if there is one. */
export function cityForHospital(h: { city: string | null; region: string | null }): City | null {
  if (!h.city || !h.region) return null;
  return getCities().find((c) => c.key === h.city && c.region === h.region) ?? null;
}

/** The city's own departments plus the nearest others within the radius, closest first. */
export function getUnitsNearCity(city: City): CityUnit[] {
  const all = getAllHospitalsWithWaits()
    .filter((h) => h.lat !== null && h.lng !== null)
    .map((h) => ({
      ...h,
      km: haversineDistance(city.lat, city.lng, h.lat!, h.lng!),
      inCity: h.city === city.key && h.region === city.region,
    }))
    .sort((a, b) => a.km - b.km);
  const own = all.filter((h) => h.inCity);
  const others = all.filter((h) => !h.inCity && h.km <= CITY_RADIUS_KM).slice(0, Math.max(0, MAX_UNITS - own.length));
  return [...own, ...others].sort((a, b) => a.km - b.km);
}

/** Nearest department with a live figure outside the list, for cities with none nearby. */
export function nearestLive(city: City, exclude: Set<string>): CityUnit | null {
  return (
    getAllHospitalsWithWaits()
      .filter((h) => h.wait_minutes !== null && h.lat !== null && h.lng !== null && !exclude.has(h.id) && !isChildrens(h))
      .map((h) => ({ ...h, km: haversineDistance(city.lat, city.lng, h.lat!, h.lng!), inCity: false }))
      .sort((a, b) => a.km - b.km)[0] ?? null
  );
}

/** Other cities with pages, closest first. */
export function getNearbyCities(city: City, limit = 8): (City & { km: number })[] {
  return getCities()
    .filter((c) => c.slug !== city.slug)
    .map((c) => ({ ...c, km: haversineDistance(city.lat, city.lng, c.lat, c.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

/** Biggest cities first, for shortcut chips (by departments within the radius). */
export const MAJOR_CITY_KEYS = [
  "Toronto|Ontario", "Montréal|Quebec", "Vancouver|British Columbia", "Calgary|Alberta", "Edmonton|Alberta",
  "Ottawa|Ontario", "Winnipeg|Manitoba", "Québec|Quebec", "Hamilton|Ontario", "Brampton|Ontario",
  "Mississauga|Ontario", "Surrey|British Columbia", "Halifax|Nova Scotia", "London|Ontario", "Victoria|British Columbia",
  "Gatineau|Quebec", "Laval|Quebec", "Kitchener|Ontario", "Windsor|Ontario", "Saskatoon|Saskatchewan",
  "Regina|Saskatchewan", "Moncton|New Brunswick", "Sherbrooke|Quebec", "St. John's|Newfoundland and Labrador",
];

export function majorCities(): City[] {
  const by = new Map(getCities().map((c) => [`${c.key}|${c.region}`, c]));
  return MAJOR_CITY_KEYS.map((k) => by.get(k)).filter((c): c is City => !!c);
}
