import Link from "next/link";
import type { Metadata } from "next";
import { alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Data Sources and Licences for Canadian ER Wait Times",
  description:
    "Every source of emergency department wait figures used by ER Wait Times Canada, what it publishes, and the terms it is used under.",
  alternates: alternatesFor("/data-sources/"),
};

const SOURCES = [
  {
    name: "Alberta Health Services: Emergency Department Wait Times",
    url: "https://www.albertahealthservices.ca/waittimes/waittimes.aspx",
    covers: "Emergency departments and urgent care centres in Calgary, Edmonton and other Alberta communities.",
    metric: "Estimated wait to see a physician.",
    terms: "Publicly published by AHS; used with attribution under the website's terms of use.",
  },
  {
    name: "edwaittimes.ca (Vancouver Coastal Health, Fraser Health, Providence Health Care, PHSA)",
    url: "https://edwaittimes.ca/",
    covers: "Emergency departments and urgent and primary care centres in the BC Lower Mainland and Sea-to-Sky. Fraser Health sites are listed but have shown no figure since Fraser Health paused its wait times in August 2026. Figures for part-time departments are dropped while edwaittimes.ca shows them as closed.",
    metric: "Time within which 9 in 10 patients have been seen.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Island Health: Find care",
    url: "https://www.islandhealth.ca/find-care",
    covers: "Emergency departments on Vancouver Island.",
    metric: "Estimated wait after triage to see a doctor or nurse practitioner, based on current ER activity and updated about every 5 minutes.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Gouvernement du Québec: Situation dans les urgences (Québec.ca)",
    url: "https://www.quebec.ca/sante/systeme-et-services-de-sante/organisation-des-services/donnees-systeme-sante-quebecois-services/situation-urgences",
    covers: "Emergency departments across Quebec.",
    metric: "Estimated wait for a non-priority case; people waiting; people in the department.",
    terms: "Publicly published by the Government of Quebec; used with attribution.",
  },
  {
    name: "Ministère de la Santé et des Services sociaux: hourly emergency department data (Données Québec)",
    url: "https://www.donneesquebec.ca/",
    covers: "Stretcher occupancy and operating establishment for Quebec emergency departments.",
    metric: "Stretcher occupancy rate.",
    terms:
      "Creative Commons Attribution 4.0 International (CC BY 4.0). Source: Ministère de la Santé et des Services sociaux du Québec. We joined this data to Québec.ca figures by facility name and did not otherwise modify it.",
  },
  {
    name: "Winnipeg Regional Health Authority: Emergency and urgent care wait times",
    url: "https://wrha.mb.ca/wait-times/",
    covers: "Winnipeg emergency departments and urgent care centres.",
    metric: "Estimated wait to see a physician; people waiting and being treated.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Hamilton Health Sciences and St. Joseph's Healthcare Hamilton: ED wait times",
    url: "https://waittimes.stjoes.ca/",
    covers: "Hamilton-area emergency departments and urgent care.",
    metric: "Average wait over the last six hours.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Sunnybrook Health Sciences Centre: ED wait times",
    url: "https://sunnybrook.ca/",
    covers: "Sunnybrook's emergency department, Toronto.",
    metric: "Predicted time within which most patients are seen.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Niagara Health, Health Sciences North and Headwaters Health Care Centre (Oculys wait-time service)",
    url: "https://www.niagarahealth.on.ca/",
    covers: "Niagara Health sites and urgent care centres; Health Sciences North (Sudbury); Headwaters (Orangeville).",
    metric: "Current average wait to see a doctor or nurse practitioner.",
    terms: "Publicly published by each hospital; used with attribution under the website's terms of use.",
  },
  {
    name: "Waterloo Regional Health Network (WRHN)",
    url: "https://www.wrhn.ca/",
    covers: "WRHN Midtown and WRHN Queen's Blvd, Kitchener.",
    metric: "Longest expected wait to see a doctor or nurse practitioner, from arrival.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Windsor Regional Hospital and Erie Shores HealthCare",
    url: "https://www.transformsso.ca/ED_Wait_Time/",
    covers: "Ouellette and Metropolitan campuses (Windsor); Erie Shores HealthCare (Leamington).",
    metric: "Current average wait to see an emergency department provider.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "London Health Sciences Centre: ED wait times",
    url: "https://www.lhsc.on.ca/adult-ed/emergency-department-wait-times",
    covers: "University Hospital, Victoria Hospital and Children's Hospital, London.",
    metric: "Estimated wait to see a physician for less urgent patients (adult sites); current wait to see a physician (Children's).",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Royal Victoria Regional Health Centre: Smart ED Queue",
    url: "https://bi.rvh.on.ca:444/SEQ_PublicFacing",
    covers: "Royal Victoria Regional Health Centre, Barrie.",
    metric: "Estimated wait time.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Brant Community Healthcare System: ED wait",
    url: "https://www.bchsys.org/",
    covers: "Brantford General Hospital.",
    metric: "Time within which 9 in 10 patients see a physician. Shown only when the hospital's figure is less than six hours old.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Government of New Brunswick: Emergency Department Visit Duration",
    url: "https://waittimes-en.prod.rtanalytics.gnb-doh.vsfcloud.com/",
    covers: "Horizon Health Network and Vitalité Health Network emergency departments.",
    metric: "Projected range for the total length of a visit (not the wait to see a health-care professional).",
    terms: "Publicly published by the Government of New Brunswick; used with attribution.",
  },
  {
    name: "Nova Scotia Health: Emergency department wait times",
    url: "https://www.nshealth.ca/emergency-care/emergency-department-wait-times",
    covers: "Regional emergency departments across Nova Scotia, including the Halifax Infirmary and Dartmouth General.",
    metric:
      "Predicted range of the wait to see a doctor or nurse practitioner for less urgent (CTAS 3 to 5) patients arriving in the next hour; Nova Scotia Health says about 7 in 10 patients are seen before the upper figure. Not shown while a department is closed.",
    terms: "Publicly published by Nova Scotia Health; used with attribution under the website's terms of use.",
  },
  {
    name: "Ross Memorial, Stevenson Memorial, West Parry Sound and Espanola Regional (Oculys wait-time service)",
    url: "https://www.rmh.org/",
    covers: "Ross Memorial Hospital (Lindsay), Stevenson Memorial Hospital (Alliston), West Parry Sound Health Centre and Espanola Regional Hospital.",
    metric: "Estimated wait from triage to be seen by a doctor (or nurse practitioner), shown within each hospital's own display limits.",
    terms: "Publicly published by each hospital; used with attribution under the website's terms of use.",
  },
  {
    name: "North Bay Regional Health Centre: ED wait time",
    url: "https://edwait.nbrhc.on.ca/web/",
    covers: "North Bay Regional Health Centre.",
    metric: "Estimated wait for non-urgent patients, from registration, as described by the hospital.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Georgian Bay General Hospital: Smart ED Queue",
    url: "https://bi.rvh.on.ca:8443/GBGHSEQ_PublicFacing",
    covers: "Georgian Bay General Hospital, Midland.",
    metric: "Estimated wait time.",
    terms: "Publicly published; used with attribution under the website's terms of use.",
  },
  {
    name: "Ontario hospital dashboards published with Microsoft Power BI",
    url: "https://www.williamoslerhs.ca/areas-of-care/emergency-and-urgent-care/emergency-and-urgent-care-wait-times/",
    covers:
      "William Osler (Brampton Civic, Etobicoke General, Peel Memorial urgent care), Lakeridge Health (Oshawa, Ajax Pickering, Bowmanville, Port Perry), Oak Valley Health (Markham Stouffville, Uxbridge), Southlake (Newmarket), Northumberland Hills (Cobourg), Peterborough Regional, Chatham-Kent Health Alliance (Chatham, Wallaceburg) and UHN (Toronto General, Toronto Western).",
    metric:
      "Each hospital's own figure, labelled as it describes it: the time within which 8 in 10 patients see a doctor (Osler, UHN); the range of waits observed over the past two hours (Lakeridge); an estimated wait to see a provider (Oak Valley, Northumberland Hills, Chatham-Kent); or the recent average wait to see a doctor (Southlake, Peterborough).",
    terms:
      "Read from the public dashboards each hospital embeds on its own website, using the same anonymous requests a browser makes; used with attribution.",
  },
];

const DIRECTORY = [
  {
    name: "McGaughey, T. and Peters, P. A. (2024). Where should we go: Estimating travel times for modelling accessibility to 24-hour emergency departments in Canada. Scientific Data 11, 853.",
    url: "https://github.com/tomoko-mcgaughey/Travel-Times-Canada",
    use: "List and verified coordinates of 24-hour emergency departments (January 2023).",
    licence: "Released into the public domain by the authors.",
  },
  {
    name: "Statistics Canada: The Open Database of Healthcare Facilities (ODHF), version 1.1",
    url: "https://www.statcan.gc.ca/en/lode/databases/odhf",
    use: "Coordinates for hospitals not covered above, and territorial hospitals.",
    licence: "Contains information licensed under the Open Government Licence – Canada.",
  },
  {
    name: "Province of British Columbia (HealthLink BC): Emergency Rooms in BC; Hospitals in BC; Urgent and Primary Care Centres",
    url: "https://catalogue.data.gov.bc.ca/dataset/emergency-rooms-in-bc",
    use: "BC emergency rooms (including part-time), urgent and primary care centres, hours, websites and coordinates.",
    licence: "Contains information licensed under the Open Government Licence – British Columbia.",
  },
  {
    name: "Ontario Ministry of Health: General hospital locations",
    url: "https://data.ontario.ca/dataset/general-hospital-locations",
    use: "Current Ontario hospital site names and corporations.",
    licence: "Contains information licensed under the Open Government Licence – Ontario.",
  },
  {
    name: "Province of Manitoba: Manitoba Regional Health Authorities",
    url: "https://geoportal.gov.mb.ca/datasets/manitoba::manitoba-regional-health-authorities",
    use: "Which regional health authority each Manitoba hospital is in.",
    licence: "OpenMB Information and Data Use Licence.",
  },
];

export default function DataSourcesPage() {
  return (
    <ContentPage
      title="Data sources"
      crumb="Data sources"
      intro="Every live figure on this site comes from one of the public sources below. We are not affiliated with any of them."
    >
      {SOURCES.map((s) => (
        <Section key={s.name} title={s.name}>
          <p>{s.covers}</p>
          <p>
            <strong>Figure:</strong> {s.metric}
          </p>
          <p>
            <strong>Terms:</strong> {s.terms}
          </p>
          <p>
            <a href={s.url} className="text-[#12355B] underline break-all" rel="noopener" target="_blank">
              {s.url}
            </a>
          </p>
        </Section>
      ))}
      <Section title="Provinces and hospitals without a readable live source">
        <p>
          Prince Edward Island publishes emergency department waits behind a bot check that does not permit automated
          access, so we do not show them. Some Ontario hospitals (including Trillium Health Partners and Halton
          Healthcare) did not respond to our requests, and Kingston Health Sciences Centre, Montfort and Sault Area
          Hospital block automated requests. Saskatchewan,
          Newfoundland and Labrador, the territories and most Ontario hospitals publish no live ER wait figures.
          Departments in these areas are listed with &ldquo;No live data published&rdquo;.
        </p>
      </Section>
      <Section title="Hospital list and locations">
        <p>
          The list of emergency departments, and their map locations, is built from the open datasets below (see our{" "}
          <Link href="/methodology" className="text-[#12355B] underline">methodology</Link>). Where a live source
          publishes its own location, we use that. A few departments without a usable match have no map location.
          Corrections are welcome via our <Link href="/contact" className="text-[#12355B] underline">contact page</Link>.
        </p>
        <ul className="list-disc pl-5 space-y-3">
          {DIRECTORY.map((d) => (
            <li key={d.name}>
              <a href={d.url} className="text-[#12355B] underline" rel="noopener" target="_blank">
                {d.name}
              </a>
              <br />
              <span className="text-sm">
                {d.use} {d.licence}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </ContentPage>
  );
}
