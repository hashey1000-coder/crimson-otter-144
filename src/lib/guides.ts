export interface Guide {
  slug: string;
  title: string;
  description: string;
  category: string;
  readTime: string;
  lastReviewed: string;
  content: string;
}

// General information only, written for Canada. Not reviewed by a clinician.
// Avoid statistics unless a source is linked in the text.
export const GUIDES: Guide[] = [
  {
    slug: "er-or-walk-in-clinic",
    title: "ER, urgent care, walk-in clinic, family doctor, 811 or 911?",
    description:
      "How to choose between calling 911, going to an emergency department, an urgent care centre, a walk-in clinic, your family doctor, or calling a health line.",
    category: "Choosing a service",
    readTime: "6 min read",
    lastReviewed: "December 2026",
    content: `
## Call 911 for anything that could be life-threatening

Call 911 (or your local emergency number) straight away for:

- **Chest pain, pressure or tightness**, especially with shortness of breath, sweating or pain spreading to the arm, jaw or back
- **Signs of a stroke**: face drooping, arm weakness, speech difficulty. Note the time symptoms started
- **Severe difficulty breathing**
- **Severe bleeding** that does not stop with firm pressure
- **Unconsciousness, a seizure, or sudden confusion**
- **A serious injury**, such as a major fall, a car crash or a head injury with drowsiness or vomiting
- **A severe allergic reaction**, such as swelling of the face or throat, or trouble breathing
- **A suspected overdose or poisoning**

Do not drive yourself, and do not wait because of a posted ER wait. Paramedics can start treatment on the way, and patients who arrive by ambulance are still triaged by need.

## Go to an emergency department for serious but stable problems

An emergency department (ER) is the right place for problems that need hospital resources soon, for example a suspected broken bone with deformity, a deep cut, a high fever in a young baby, severe abdominal pain, or worsening symptoms of a known condition. ERs are open 24 hours a day, though some smaller and rural EDs in Canada have temporary closures or reduced hours; check before you travel.

## Urgent care centres: urgent, but not life-threatening

Urgent care centres treat problems that need attention today but are not emergencies: sprains, minor fractures, cuts that need stitches, infections and similar. In British Columbia, urgent and primary care centres (UPCCs) also offer same-day primary care. Many have limited hours, and services vary, so check what the centre can do (for example, X-ray) before you go. Urgent care is not a substitute for an ER for serious symptoms.

## Walk-in clinics and your family doctor

For non-urgent problems such as a cough, a rash, a prescription renewal or a mild infection, a walk-in clinic, your family doctor or nurse practitioner, or a virtual care service is usually more appropriate. In several provinces, pharmacists can also assess and prescribe for some minor ailments; the list of conditions differs by province.

## Not sure? Call your health line

Most provinces and territories run a free, confidential health line staffed by registered nurses, usually by dialling **811**. A nurse can help you decide whether you need an ER, another service, or home care. Services, hours and numbers differ between provinces; see our [health lines by province](/guides/health-lines-by-province/) guide.

## Why the right choice matters

ERs see the sickest patients first using triage (see [how ER triage works](/guides/triage-ctas-explained/)). If your problem is less urgent, you may wait a long time even when a posted figure looks short. Choosing the right service can get you care sooner and keeps the ER free for emergencies.
`,
  },
  {
    slug: "triage-ctas-explained",
    title: "How ER triage works in Canada: the CTAS levels explained",
    description:
      "Canadian emergency departments use the Canadian Triage and Acuity Scale (CTAS) to decide who is seen first. Here is what each level means.",
    category: "In the ER",
    readTime: "5 min read",
    lastReviewed: "December 2026",
    content: `
## Who is seen first

Canadian emergency departments do not see patients in order of arrival. A triage nurse assesses each patient soon after they arrive and assigns a level on the **Canadian Triage and Acuity Scale (CTAS)**, a national tool developed by emergency physicians and nurses and maintained through the Canadian Association of Emergency Physicians (CAEP). The sickest patients are seen first.

## The five CTAS levels

| Level | Name | Examples | Guideline time to physician assessment |
|---|---|---|---|
| 1 | Resuscitation | Cardiac arrest, major trauma, severe breathing failure | Immediate |
| 2 | Emergent | Chest pain likely to be cardiac, signs of a stroke, severe infection | Within 15 minutes |
| 3 | Urgent | Moderate breathing difficulty, moderate pain, some head injuries | Within 30 minutes |
| 4 | Less urgent | Minor fractures, cuts needing stitches, urinary symptoms | Within 60 minutes |
| 5 | Non-urgent | Sore throat, minor bites, prescription refills | Within 120 minutes |

The times are the scale's guideline objectives, not guarantees. When an ER is busy, less urgent patients often wait much longer.

## What this means for posted wait times

Most published ER wait figures describe less urgent patients, because the sickest are seen right away. For example, Quebec's figure is an estimated wait for a non-priority case, and edwaittimes.ca shows the time within which 9 in 10 patients have been seen. Your own wait depends on your triage level and on what arrives after you, such as ambulances.

## Re-triage

If your condition changes while you wait, for example your pain worsens, you feel faint, or new symptoms appear, tell the triage nurse straight away. You can be reassessed and moved up.

## Further reading

- Canadian Association of Emergency Physicians: CTAS resources at caep.ca
`,
  },
  {
    slug: "health-lines-by-province",
    title: "Health lines by province and territory (811 and others)",
    description:
      "Free nurse advice lines across Canada: who runs them and how to reach them. Most provinces use 811, but services differ.",
    category: "Choosing a service",
    readTime: "4 min read",
    lastReviewed: "December 2026",
    content: `
## Free advice from a registered nurse

Most provinces and territories run a free, confidential health line where you can speak to a registered nurse, usually 24 hours a day. It can help you decide whether you need an ER, a clinic or home care. **In an emergency, call 911 instead.**

Services, names and hours change. Always check your provincial or territorial health website for the current details.

| Province or territory | Service | How to reach it |
|---|---|---|
| British Columbia | HealthLink BC | 811 |
| Alberta | Health Link | 811 |
| Saskatchewan | HealthLine | 811 |
| Manitoba | Health Links – Info Santé | See the Manitoba government website for the current number |
| Ontario | Health811 | 811 |
| Quebec | Info-Santé 811 (health) and Info-Social 811 (psychosocial) | 811 |
| New Brunswick | Tele-Care 811 | 811 |
| Nova Scotia | 811 | 811 |
| Prince Edward Island | 811 | 811 |
| Newfoundland and Labrador | 811 HealthLine | 811 |
| Yukon | 811 | 811 |
| Northwest Territories and Nunavut | Check your territorial health department | — |

## Things to know

- 811 is a provincial service: calling it connects you to the line for the province you are calling from.
- Some lines also offer dietitians, pharmacists or mental health support at certain hours.
- Interpretation is available on many lines; ask when you call.
- For poisoning, contact your provincial poison centre (the number is on your health line's website), or call 911 if the person is unwell.
`,
  },
  {
    slug: "understanding-er-wait-figures",
    title: "Why ER wait figures differ between provinces",
    description:
      "Alberta, BC, Quebec, Manitoba and Ontario hospitals publish different measurements. Here is what each figure on this site means.",
    category: "About the data",
    readTime: "4 min read",
    lastReviewed: "December 2026",
    content: `
## There is no single Canadian ER wait figure

Each province, health authority or hospital decides what to publish. The numbers on this site are labelled with what they measure, and we never rank different kinds of figure against each other.

- **Alberta Health Services** and the **Winnipeg Regional Health Authority** publish an estimated wait to see a physician.
- **edwaittimes.ca** (Vancouver Coastal Health, Providence Health Care and PHSA; Fraser Health paused its figures in August 2026) shows the time within which 9 in 10 patients have been seen by a physician or nurse practitioner, based on recent patients.
- **Island Health** publishes an estimated wait after triage to see a doctor or nurse practitioner, based on current activity and updated about every 5 minutes.
- **The Government of Quebec** publishes an estimated wait for a non-priority case, along with the number of people waiting and in the department. Its open data adds stretcher occupancy.
- **Hamilton Health Sciences** with **St. Joseph's Healthcare Hamilton** shows the average wait over the last six hours.
- **Sunnybrook** publishes a predicted time within which most patients are seen.
- **Other Ontario hospitals** (Niagara Health, Health Sciences North, Headwaters, Windsor Regional and Erie Shores) publish a current average wait to see a doctor; WRHN in Kitchener publishes the longest expected wait; London Health Sciences Centre publishes an estimate for less urgent patients; Royal Victoria in Barrie, Georgian Bay General, Ross Memorial, Stevenson Memorial, West Parry Sound and Espanola publish an estimated wait to see a doctor; North Bay publishes an estimate for non-urgent patients; William Osler and UHN publish the time within which 8 in 10 patients see a doctor; Lakeridge shows the range of waits observed over the past two hours; Oak Valley, Northumberland Hills and Chatham-Kent publish an estimated wait; Southlake and Peterborough publish a recent average; Brant publishes the time within which 9 in 10 patients are seen.
- **New Brunswick** publishes a projected range for the total length of a visit, from arrival to leaving. This is not a wait to see a doctor, so it is always shown as a range and labelled separately.
- **Nova Scotia Health** publishes an hourly predicted range of the wait to see a doctor or nurse practitioner for less urgent patients; about 7 in 10 are seen before the upper figure.

Many provinces, including most smaller Ontario hospitals, Saskatchewan, Newfoundland and Labrador and the territories, do not publish live figures. PEI publishes waits but does not permit automated access, and Fraser Health in BC paused its figures in August 2026.

## Read every figure as a guide

All figures are estimates or summaries of recent patients. Your own wait depends on your [triage level](/guides/triage-ctas-explained/) and on how busy the department becomes. See our [methodology](/methodology/) and [data sources](/data-sources/) pages for details.
`,
  },
];

export function getGuideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
