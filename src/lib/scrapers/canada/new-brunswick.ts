import { fetchJson, storeSites, type Site, type SourceResult } from "./common";

/**
 * New Brunswick: the province's "Emergency Department Visit Duration"
 * dashboard (linked from MyHealthNB) reads a public ArcGIS feature service.
 * It is a projected RANGE of total visit length, not a wait to see a doctor;
 * NB says: "This is not a reflection of wait time to see a health-care
 * professional." Stored with metric visit_length_range and the range as the
 * band; wait_minutes holds the top of the range (for ordering only).
 */
const DATA =
  "https://services7.arcgis.com/BuriUAtfp8cZMlDt/arcgis/rest/services/dev_waittimes_exb_hfl_6da46_c5905_9256e/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=false&f=json";
const PAGE = "https://waittimes-en.prod.rtanalytics.gnb-doh.vsfcloud.com/";

const CITY: Record<string, string> = {
  "Dr. Everett Chalmers Regional Hospital": "Fredericton",
  "Campbellton Regional Hospital": "Campbellton",
  "Edmundston Regional Hospital": "Edmundston",
  "Grand Manan Hospital": "Grand Manan",
  "The Moncton Hospital": "Moncton",
  "Miramichi Regional Hospital": "Miramichi",
  "Hotel-Dieu of St. Joseph": "Perth-Andover",
  "Sackville Memorial Hospital": "Sackville",
  "Saint John Regional Hospital": "Saint John",
  "Hôtel-Dieu Saint-Joseph de Saint-Quentin": "Saint-Quentin",
  "Charlotte County Hospital": "St. Stephen",
  "Sussex Health Centre": "Sussex",
  "Tracadie Hospital": "Tracadie",
  "Chaleur Regional Hospital": "Bathurst",
  "Grand Falls General Hospital": "Grand Falls",
  "Stella-Maris-de-Kent Hospital": "Sainte-Anne-de-Kent",
  "Oromocto Public Hospital": "Oromocto",
  "Dr. Georges-L.-Dumont University Hospital Centre": "Moncton",
  "Upper River Valley Hospital": "Waterville",
  "Enfant-Jésus RHSJ Hospital": "Caraquet",
};

interface Attr {
  hospital_name: string;
  rha: string;
  latitude: number | null;
  longitude: number | null;
  wait_low: number | null;
  wait_high: number | null;
  ed_wait_range: string | null;
  opening_hours: string | null;
}

export async function scrapeNewBrunswick(): Promise<SourceResult> {
  const d = await fetchJson<{ features: { attributes: Attr }[] }>(DATA);
  const sites: Site[] = d.features.map(({ attributes: a }) => {
    const name = a.hospital_name.trim();
    const vitalite = /vitalit/i.test(a.rha);
    const range = a.ed_wait_range ?? "";
    const has = /^\d+\s*-\s*\d+\s*hrs?$/i.test(range) && typeof a.wait_high === "number";
    return {
      name,
      city: CITY[name] ?? null,
      province: "NB",
      type: "ED",
      authority: vitalite
        ? { slug: "vitalite-health-network", name: "Vitalité Health Network", url: "https://vitalitenb.ca/" }
        : { slug: "horizon-health-network", name: "Horizon Health Network", url: "https://horizonnb.ca/" },
      metric: "visit_length_range",
      sourceUrl: PAGE,
      website: vitalite ? "https://vitalitenb.ca/" : "https://horizonnb.ca/",
      lat: a.latitude,
      lng: a.longitude,
      openingHours: a.opening_hours,
      reading: {
        waitMinutes: has ? a.wait_high! * 60 : null,
        waitBand: has ? range.replace(/\s*-\s*/, "–") : null,
      },
    };
  });
  return storeSites("New Brunswick ED visit duration (GNB)", sites);
}
