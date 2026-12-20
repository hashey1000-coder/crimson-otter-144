/**
 * Provinces and territories, with an honest one-line summary of what each
 * publishes about emergency-department waits. Hospitals store the full
 * province name in `hospitals.region`; pages live at /provinces/[slug]/.
 */
export interface Province {
  code: string;
  name: string;
  slug: string;
  /** What the province (or its health authorities) publishes, in plain words. */
  publishes: string;
  /** IANA time zone used to show local times for its hospitals. */
  tz: string;
  /** Free nurse advice line, as listed in the health-lines guide. */
  healthLine: string;
}

const EXTRA: Record<string, { tz: string; healthLine: string }> = {
  BC: { tz: "America/Vancouver", healthLine: "HealthLink BC: call 811" },
  AB: { tz: "America/Edmonton", healthLine: "Health Link: call 811" },
  SK: { tz: "America/Regina", healthLine: "HealthLine: call 811" },
  MB: { tz: "America/Winnipeg", healthLine: "Health Links – Info Santé (see the Manitoba government website for the current number)" },
  ON: { tz: "America/Toronto", healthLine: "Health811: call 811" },
  QC: { tz: "America/Toronto", healthLine: "Info-Santé: call 811" },
  NB: { tz: "America/Moncton", healthLine: "Tele-Care: call 811" },
  NS: { tz: "America/Halifax", healthLine: "Call 811" },
  PE: { tz: "America/Halifax", healthLine: "Call 811" },
  NL: { tz: "America/St_Johns", healthLine: "811 HealthLine: call 811" },
  YT: { tz: "America/Whitehorse", healthLine: "Call 811" },
  NT: { tz: "America/Yellowknife", healthLine: "Check your territorial health department" },
  NU: { tz: "America/Iqaluit", healthLine: "Check your territorial health department" },
};

const BASE: Omit<Province, "tz" | "healthLine">[] = [
  { code: "AB", name: "Alberta", slug: "alberta", publishes: "Alberta Health Services posts estimated waits to see a physician for emergency departments and urgent care centres in Calgary, Edmonton and several other cities." },
  { code: "BC", name: "British Columbia", slug: "british-columbia", publishes: "edwaittimes.ca (Vancouver Coastal Health, Providence Health Care, PHSA) and Island Health publish waits for some sites. Fraser Health paused its wait times in August 2026. Interior Health and Northern Health do not publish live waits." },
  { code: "MB", name: "Manitoba", slug: "manitoba", publishes: "The Winnipeg Regional Health Authority posts estimated waits for Winnipeg emergency departments and urgent care centres. Rural Manitoba has no public live data." },
  { code: "NB", name: "New Brunswick", slug: "new-brunswick", publishes: "The province publishes a projected range for the total length of an emergency department visit (not the wait to see a doctor) for Horizon and Vitalité hospitals, updated about every 15 minutes." },
  { code: "NL", name: "Newfoundland and Labrador", slug: "newfoundland-and-labrador", publishes: "No live emergency-department wait data is published." },
  { code: "NS", name: "Nova Scotia", slug: "nova-scotia", publishes: "Nova Scotia Health publishes an hourly predicted range of the wait to see a doctor or nurse practitioner for less urgent patients at its regional emergency departments. Smaller departments and the IWK children's emergency department have no live figure." },
  { code: "ON", name: "Ontario", slug: "ontario", publishes: "There is no provincial live system. Some hospitals publish their own waits, in different formats and measuring different things. We read Hamilton, Sunnybrook, Niagara Health, Health Sciences North, Headwaters, WRHN (Kitchener), Windsor Regional and Erie Shores, London Health Sciences Centre, Royal Victoria (Barrie), Georgian Bay General (Midland), North Bay Regional, Ross Memorial (Lindsay), Stevenson Memorial (Alliston), West Parry Sound, Espanola and Brant, plus the dashboards of William Osler, Lakeridge, Oak Valley Health, Southlake, Northumberland Hills, Peterborough, Chatham-Kent and UHN. Trillium, Halton, Kingston and most smaller hospitals publish nothing we can read." },
  { code: "PE", name: "Prince Edward Island", slug: "prince-edward-island", publishes: "Health PEI publishes real-time waits, but its website blocks automated requests and does not permit automated access, so no PEI figures are shown here. Check Health PEI directly." },
  { code: "QC", name: "Quebec", slug: "quebec", publishes: "The Government of Quebec publishes hourly estimated waits for non-priority patients on Québec.ca, and an open (CC-BY 4.0) hourly dataset on stretcher occupancy." },
  { code: "SK", name: "Saskatchewan", slug: "saskatchewan", publishes: "The Saskatchewan Health Authority does not currently show live wait figures." },
  { code: "NT", name: "Northwest Territories", slug: "northwest-territories", publishes: "No live emergency-department wait data is published." },
  { code: "NU", name: "Nunavut", slug: "nunavut", publishes: "No live emergency-department wait data is published." },
  { code: "YT", name: "Yukon", slug: "yukon", publishes: "No live emergency-department wait data is published." },
];

export const PROVINCES: Province[] = BASE.map((p) => ({ ...p, ...EXTRA[p.code] }));

/** Time zone for a hospital's province (Eastern if unknown). */
export function tzForRegion(region: string | null | undefined): string {
  return provinceByName(region)?.tz ?? "America/Toronto";
}

export function provinceByName(name: string | null | undefined): Province | undefined {
  return PROVINCES.find((p) => p.name === name);
}

export function provinceBySlug(slug: string): Province | undefined {
  return PROVINCES.find((p) => p.slug === slug);
}

export function provinceByCode(code: string): Province | undefined {
  return PROVINCES.find((p) => p.code === code);
}
