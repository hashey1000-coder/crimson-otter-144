export interface FAQItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    question: "Where do your ER wait figures come from?",
    answer:
      "From health authorities' and hospitals' own public pages and open data: Alberta Health Services, edwaittimes.ca (Vancouver Coastal Health, Fraser Health, Providence Health Care and PHSA), Island Health, the Government of Quebec, the Winnipeg Regional Health Authority, the Government of New Brunswick, Nova Scotia Health, and a growing list of Ontario hospitals (including William Osler, UHN, Lakeridge, Southlake, Hamilton, Sunnybrook, Niagara Health, London Health Sciences Centre and Windsor Regional). The data sources page lists each one. We do not create or estimate figures ourselves.",
  },
  {
    question: "Why do figures from different provinces look so different?",
    answer:
      "Because they measure different things. Alberta and Winnipeg estimate the wait to see a doctor; edwaittimes.ca shows the time within which 9 in 10 patients are seen; Quebec estimates the wait for a non-priority case; Hamilton shows the average over the last six hours; Island Health estimates the wait after triage; Sunnybrook publishes a prediction; several other Ontario hospitals publish current averages or estimates; Nova Scotia publishes a predicted range for less urgent patients; New Brunswick publishes a range for the total length of a visit. Every figure on this site is labelled, and we never rank figures of different types against each other.",
  },
  {
    question: "Why does my local ER have no live figure?",
    answer:
      "Most Canadian emergency departments do not publish one. Ontario has no provincial system and many of its hospitals publish nothing, or publish only in dashboards we cannot read; Saskatchewan, Newfoundland and Labrador and the territories publish none. Nova Scotia and PEI publish waits, but we cannot currently read them with a plain web request. Where there is no figure we say so rather than guessing.",
  },
  {
    question: "Will I be seen in the time shown?",
    answer:
      "Not necessarily. Emergency departments use triage (the Canadian Triage and Acuity Scale), so the sickest patients are seen first. If you are less urgent, you can wait longer than the figure; if you are very unwell, you will be seen sooner. Figures can also change quickly after an ambulance arrival or a major trauma.",
  },
  {
    question: "When should I call 911 instead?",
    answer:
      "Call 911 for anything that could be life-threatening: chest pain or pressure, signs of a stroke (face drooping, arm weakness, speech difficulty), severe difficulty breathing, severe bleeding, a serious injury, or someone who is unconscious or having a seizure. Do not drive yourself, and do not delay because of a posted wait.",
  },
  {
    question: "Is there a number I can call for advice first?",
    answer:
      "Most provinces have a free, 24-hour health line staffed by registered nurses, usually on 811 (for example HealthLink BC, Health Link in Alberta, Health Links – Info Santé in Manitoba, Health811 in Ontario and Info-Santé 811 in Quebec). Services and hours differ by province and territory; our health lines guide has details.",
  },
  {
    question: "Is an urgent care centre the same as an ER?",
    answer:
      "No. Urgent care centres (and BC's urgent and primary care centres) treat urgent but not life-threatening problems, often with limited hours. They are not a substitute for an emergency department for serious conditions. We label each department's type on its page.",
  },
  {
    question: "Is this site run by the government or a hospital?",
    answer:
      "No. ER Wait Times Canada is an independent project. It is not affiliated with, or endorsed by, any government, health authority or hospital. It is not medical advice.",
  },
  {
    question: "Is the site available in French?",
    answer:
      "Not yet. Quebec hospitals are listed under their official French names, and a French version of the site is planned.",
  },
];
