import type { Authority, Site } from "../scrapers/canada/common";

/**
 * Emergency departments with NO live wait we can read, so that people
 * searching for them find an honest "no live data published" page rather than
 * nothing. This is a starting list of larger and regional EDs, not yet every
 * ED in Canada (roughly 850). Coordinates are deliberately null: we add them
 * only when checked against an authoritative source.
 *
 * Departments covered by a live source (AHS, edwaittimes.ca, Island Health,
 * Québec.ca, Hamilton, Sunnybrook, WRHA) are created by their scrapers and are
 * not repeated here.
 */
const A = (slug: string, name: string, url: string): Authority => ({ slug, name, url });

const UHN = A("university-health-network", "University Health Network", "https://www.uhn.ca/");
const UNITY = A("unity-health-toronto", "Unity Health Toronto", "https://unityhealth.to/");
const SHN = A("scarborough-health-network", "Scarborough Health Network", "https://www.shn.ca/");
const THP = A("trillium-health-partners", "Trillium Health Partners", "https://www.thp.ca/");
const OSLER = A("william-osler-health-system", "William Osler Health System", "https://www.williamoslerhs.ca/");
const MACK = A("mackenzie-health", "Mackenzie Health", "https://www.mackenziehealth.ca/");
const LAKERIDGE = A("lakeridge-health", "Lakeridge Health", "https://www.lh.ca/");
const HALTON = A("halton-healthcare", "Halton Healthcare", "https://www.haltonhealthcare.on.ca/");
const NIAGARA = A("niagara-health", "Niagara Health", "https://www.niagarahealth.on.ca/");
const TOH = A("the-ottawa-hospital", "The Ottawa Hospital", "https://www.ottawahospital.on.ca/");
const LHSC = A("london-health-sciences-centre", "London Health Sciences Centre", "https://www.lhsc.on.ca/");
const WRH = A("windsor-regional-hospital", "Windsor Regional Hospital", "https://www.wrh.on.ca/");
const SHA = A("saskatchewan-health-authority", "Saskatchewan Health Authority", "https://www.saskhealthauthority.ca/");
const NSH = A("nova-scotia-health", "Nova Scotia Health", "https://www.nshealth.ca/");
const HORIZON = A("horizon-health-network", "Horizon Health Network", "https://horizonnb.ca/");
const VITALITE = A("vitalite-health-network", "Vitalité Health Network", "https://vitalitenb.ca/");
const HPEI = A("health-pei", "Health PEI", "https://www.princeedwardisland.ca/en/topic/health-pei");
const NLHS = A("nl-health-services", "NL Health Services", "https://www.nlhealthservices.ca/");
const IH = A("interior-health", "Interior Health", "https://www.interiorhealth.ca/");
const NH = A("northern-health", "Northern Health", "https://www.northernhealth.ca/");

type Row = [name: string, city: string, province: string, authority: Authority, type?: "ED" | "UCC"];

const ROWS: Row[] = [
  // Ontario: no provincial live system
  ["Toronto General Hospital", "Toronto", "ON", UHN],
  ["Toronto Western Hospital", "Toronto", "ON", UHN],
  ["Mount Sinai Hospital", "Toronto", "ON", A("sinai-health", "Sinai Health", "https://www.sinaihealth.ca/")],
  ["St. Michael's Hospital", "Toronto", "ON", UNITY],
  ["St. Joseph's Health Centre", "Toronto", "ON", UNITY],
  ["Michael Garron Hospital", "Toronto", "ON", A("michael-garron-hospital", "Michael Garron Hospital", "https://www.tehn.ca/")],
  ["North York General Hospital", "Toronto", "ON", A("north-york-general-hospital", "North York General Hospital", "https://www.nygh.on.ca/")],
  ["Humber River Hospital", "Toronto", "ON", A("humber-river-health", "Humber River Health", "https://www.hrh.ca/")],
  ["The Hospital for Sick Children (SickKids)", "Toronto", "ON", A("sickkids", "The Hospital for Sick Children", "https://www.sickkids.ca/")],
  ["Scarborough General Hospital", "Toronto", "ON", SHN],
  ["Centenary Hospital", "Toronto", "ON", SHN],
  ["Birchmount Hospital", "Toronto", "ON", SHN],
  ["Mississauga Hospital", "Mississauga", "ON", THP],
  ["Credit Valley Hospital", "Mississauga", "ON", THP],
  ["Brampton Civic Hospital", "Brampton", "ON", OSLER],
  ["Etobicoke General Hospital", "Toronto", "ON", OSLER],
  ["Mackenzie Richmond Hill Hospital", "Richmond Hill", "ON", MACK],
  ["Cortellucci Vaughan Hospital", "Vaughan", "ON", MACK],
  ["Southlake Regional Health Centre", "Newmarket", "ON", A("southlake-health", "Southlake Health", "https://southlake.ca/")],
  ["Markham Stouffville Hospital", "Markham", "ON", A("oak-valley-health", "Oak Valley Health", "https://www.oakvalleyhealth.ca/")],
  ["Lakeridge Health Oshawa", "Oshawa", "ON", LAKERIDGE],
  ["Lakeridge Health Ajax Pickering", "Ajax", "ON", LAKERIDGE],
  ["Lakeridge Health Bowmanville", "Bowmanville", "ON", LAKERIDGE],
  ["Oakville Trafalgar Memorial Hospital", "Oakville", "ON", HALTON],
  ["Milton District Hospital", "Milton", "ON", HALTON],
  ["Georgetown Hospital", "Georgetown", "ON", HALTON],
  ["Joseph Brant Hospital", "Burlington", "ON", A("joseph-brant-hospital", "Joseph Brant Hospital", "https://www.josephbranthospital.ca/")],
  ["Marotta Family Hospital", "St. Catharines", "ON", NIAGARA],
  ["Niagara Health Niagara Falls Site", "Niagara Falls", "ON", NIAGARA],
  ["Niagara Health Welland Site", "Welland", "ON", NIAGARA],
  ["The Ottawa Hospital Civic Campus", "Ottawa", "ON", TOH],
  ["The Ottawa Hospital General Campus", "Ottawa", "ON", TOH],
  ["Children's Hospital of Eastern Ontario (CHEO)", "Ottawa", "ON", A("cheo", "CHEO", "https://www.cheo.on.ca/")],
  ["Queensway Carleton Hospital", "Ottawa", "ON", A("queensway-carleton-hospital", "Queensway Carleton Hospital", "https://www.qch.on.ca/")],
  ["Montfort Hospital", "Ottawa", "ON", A("hopital-montfort", "Hôpital Montfort", "https://hopitalmontfort.com/")],
  ["Kingston General Hospital", "Kingston", "ON", A("kingston-health-sciences-centre", "Kingston Health Sciences Centre", "https://kingstonhsc.ca/")],
  ["Victoria Hospital", "London", "ON", LHSC],
  ["University Hospital", "London", "ON", LHSC],
  ["Cambridge Memorial Hospital", "Cambridge", "ON", A("cambridge-memorial-hospital", "Cambridge Memorial Hospital", "https://www.cmh.org/")],
  ["Guelph General Hospital", "Guelph", "ON", A("guelph-general-hospital", "Guelph General Hospital", "https://www.gghorg.ca/")],
  ["Health Sciences North", "Sudbury", "ON", A("health-sciences-north", "Health Sciences North", "https://hsnsudbury.ca/")],
  ["Thunder Bay Regional Health Sciences Centre", "Thunder Bay", "ON", A("thunder-bay-regional-health-sciences-centre", "Thunder Bay Regional Health Sciences Centre", "https://tbrhsc.net/")],
  ["Windsor Regional Hospital – Metropolitan Campus", "Windsor", "ON", WRH],
  ["Windsor Regional Hospital – Ouellette Campus", "Windsor", "ON", WRH],
  ["Royal Victoria Regional Health Centre", "Barrie", "ON", A("royal-victoria-regional-health-centre", "Royal Victoria Regional Health Centre", "https://www.rvh.on.ca/")],
  ["Peterborough Regional Health Centre", "Peterborough", "ON", A("peterborough-regional-health-centre", "Peterborough Regional Health Centre", "https://www.prhc.on.ca/")],
  ["Brantford General Hospital", "Brantford", "ON", A("brant-community-healthcare-system", "Brant Community Healthcare System", "https://www.bchsys.org/")],
  ["Sault Area Hospital", "Sault Ste. Marie", "ON", A("sault-area-hospital", "Sault Area Hospital", "https://www.sah.on.ca/")],
  ["North Bay Regional Health Centre", "North Bay", "ON", A("north-bay-regional-health-centre", "North Bay Regional Health Centre", "https://www.nbrhc.on.ca/")],
  ["Bluewater Health Sarnia", "Sarnia", "ON", A("bluewater-health", "Bluewater Health", "https://www.bluewaterhealth.ca/")],
  ["Erie Shores HealthCare", "Leamington", "ON", A("erie-shores-healthcare", "Erie Shores HealthCare", "https://www.erieshoreshealthcare.ca/")],
  ["Chatham-Kent Health Alliance (Chatham)", "Chatham", "ON", A("chatham-kent-health-alliance", "Chatham-Kent Health Alliance", "https://www.ckha.on.ca/")],
  ["Belleville General Hospital", "Belleville", "ON", A("quinte-health", "Quinte Health", "https://quintehealth.ca/")],
  ["Orillia Soldiers' Memorial Hospital", "Orillia", "ON", A("orillia-soldiers-memorial-hospital", "Orillia Soldiers' Memorial Hospital", "https://www.osmh.on.ca/")],
  ["Collingwood General and Marine Hospital", "Collingwood", "ON", A("collingwood-general-and-marine-hospital", "Collingwood General and Marine Hospital", "https://www.cgmh.on.ca/")],
  ["Timmins and District Hospital", "Timmins", "ON", A("timmins-and-district-hospital", "Timmins and District Hospital", "https://www.tadh.com/")],

  // Saskatchewan
  ["Royal University Hospital", "Saskatoon", "SK", SHA],
  ["St. Paul's Hospital", "Saskatoon", "SK", SHA],
  ["Saskatoon City Hospital", "Saskatoon", "SK", SHA],
  ["Jim Pattison Children's Hospital", "Saskatoon", "SK", SHA],
  ["Regina General Hospital", "Regina", "SK", SHA],
  ["Pasqua Hospital", "Regina", "SK", SHA],
  ["Victoria Hospital", "Prince Albert", "SK", SHA],
  ["Dr. F.H. Wigmore Regional Hospital", "Moose Jaw", "SK", SHA],
  ["Battlefords Union Hospital", "North Battleford", "SK", SHA],
  ["Yorkton Regional Health Centre", "Yorkton", "SK", SHA],
  ["Cypress Regional Hospital", "Swift Current", "SK", SHA],

  // Nova Scotia (EDs without a Nova Scotia Health prediction; the rest come from the live feed)
  ["Halifax Infirmary (QEII Health Sciences Centre)", "Halifax", "NS", NSH],
  ["Dartmouth General Hospital", "Dartmouth", "NS", NSH],
  ["IWK Health Centre", "Halifax", "NS", A("iwk-health", "IWK Health", "https://www.iwkhealth.ca/")],
  ["Cobequid Community Health Centre", "Lower Sackville", "NS", NSH],
  ["Cape Breton Regional Hospital", "Sydney", "NS", NSH],
  ["Aberdeen Hospital", "New Glasgow", "NS", NSH],
  ["Colchester East Hants Health Centre", "Truro", "NS", NSH],
  ["Valley Regional Hospital", "Kentville", "NS", NSH],
  ["Yarmouth Regional Hospital", "Yarmouth", "NS", NSH],
  ["South Shore Regional Hospital", "Bridgewater", "NS", NSH],
  ["St. Martha's Regional Hospital", "Antigonish", "NS", NSH],
  ["Cumberland Regional Health Care Centre", "Amherst", "NS", NSH],

  // New Brunswick
  ["The Moncton Hospital", "Moncton", "NB", HORIZON],
  ["Saint John Regional Hospital", "Saint John", "NB", HORIZON],
  ["Dr. Everett Chalmers Regional Hospital", "Fredericton", "NB", HORIZON],
  ["Miramichi Regional Hospital", "Miramichi", "NB", HORIZON],
  ["Upper River Valley Hospital", "Waterville", "NB", HORIZON],
  ["Dr. Georges-L.-Dumont University Hospital Centre", "Moncton", "NB", VITALITE],
  ["Chaleur Regional Hospital", "Bathurst", "NB", VITALITE],
  ["Edmundston Regional Hospital", "Edmundston", "NB", VITALITE],
  ["Campbellton Regional Hospital", "Campbellton", "NB", VITALITE],

  // Prince Edward Island (Health PEI publishes live waits; its site blocks automated requests)
  ["Queen Elizabeth Hospital", "Charlottetown", "PE", HPEI],
  ["Prince County Hospital", "Summerside", "PE", HPEI],
  ["Kings County Memorial Hospital", "Montague", "PE", HPEI],
  ["Western Hospital", "Alberton", "PE", HPEI],

  // Newfoundland and Labrador
  ["Health Sciences Centre", "St. John's", "NL", NLHS],
  ["St. Clare's Mercy Hospital", "St. John's", "NL", NLHS],
  ["Janeway Children's Health and Rehabilitation Centre", "St. John's", "NL", NLHS],
  ["Carbonear General Hospital", "Carbonear", "NL", NLHS],
  ["Central Newfoundland Regional Health Centre", "Grand Falls-Windsor", "NL", NLHS],
  ["James Paton Memorial Regional Health Centre", "Gander", "NL", NLHS],
  ["Western Memorial Regional Hospital", "Corner Brook", "NL", NLHS],
  ["Labrador Health Centre", "Happy Valley-Goose Bay", "NL", NLHS],

  // Territories
  ["Whitehorse General Hospital", "Whitehorse", "YT", A("yukon-hospitals", "Yukon Hospitals", "https://yukonhospitals.ca/")],
  ["Stanton Territorial Hospital", "Yellowknife", "NT", A("nthssa", "Northwest Territories Health and Social Services Authority", "https://www.nthssa.ca/")],
  ["Qikiqtani General Hospital", "Iqaluit", "NU", A("nunavut-health", "Government of Nunavut, Department of Health", "https://www.gov.nu.ca/en/health")],

  // British Columbia outside edwaittimes.ca and Island Health
  ["Kelowna General Hospital", "Kelowna", "BC", IH],
  ["Royal Inland Hospital", "Kamloops", "BC", IH],
  ["Penticton Regional Hospital", "Penticton", "BC", IH],
  ["Vernon Jubilee Hospital", "Vernon", "BC", IH],
  ["Kootenay Boundary Regional Hospital", "Trail", "BC", IH],
  ["East Kootenay Regional Hospital", "Cranbrook", "BC", IH],
  ["University Hospital of Northern British Columbia", "Prince George", "BC", NH],
  ["Fort St. John Hospital", "Fort St. John", "BC", NH],

  // Manitoba outside Winnipeg
  ["Brandon Regional Health Centre", "Brandon", "MB", A("prairie-mountain-health", "Prairie Mountain Health", "https://prairiemountainhealth.ca/")],
  ["Thompson General Hospital", "Thompson", "MB", A("northern-health-region", "Northern Health Region", "https://northernhealthregion.com/")],
  ["Bethesda Regional Health Centre", "Steinbach", "MB", A("southern-health-sante-sud", "Southern Health-Santé Sud", "https://www.southernhealth.ca/")],
  ["Selkirk Regional Health Centre", "Selkirk", "MB", A("interlake-eastern-rha", "Interlake-Eastern Regional Health Authority", "https://www.ierha.ca/")],
];

export const NO_LIVE_SITES: Site[] = ROWS.map(([name, city, province, authority, type]) => ({
  name,
  city,
  province,
  authority,
  type: type ?? "ED",
  metric: "none",
  sourceUrl: null,
  website: authority.url,
}));
