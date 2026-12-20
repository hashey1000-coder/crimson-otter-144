import Link from "next/link";
import type { Metadata } from "next";
import { SITE_NAME, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";
import { METRICS } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Methodology: How We Collect Canadian ER Wait Figures",
  description:
    "How ER Wait Times Canada collects, labels and displays emergency department wait figures from Canadian health authorities, and the limits of the data.",
  alternates: alternatesFor("/methodology/"),
};

export default function MethodologyPage() {
  return (
    <ContentPage
      title="Methodology"
      crumb="Methodology"
      intro="How we collect, label and show the figures on this site, and what they can and cannot tell you."
    >
      <Section title="Collection">
        <p>
          An automated job requests each source&apos;s public web page or open data file with an ordinary web request,
          typically every 30 minutes. We do not log in, solve CAPTCHAs, or work around geographic or bot restrictions.
          If a source cannot be read that way, we do not show live figures for it. Readings older than seven days are
          deleted.
        </p>
      </Section>
      <Section title="Labelling every figure">
        <p>
          Sources measure different things. Each department carries a label for the kind of figure its source
          publishes, and that label is shown next to every number:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          {Object.entries(METRICS).map(([k, m]) => (
            <li key={k}>
              <strong>{m.label}</strong>: {m.explain}
            </li>
          ))}
        </ul>
        <p>
          Where a source publishes a rounded value (for example &ldquo;8.75 hrs&rdquo;), we show it as published.
        </p>
      </Section>
      <Section title="What we never do">
        <ul className="list-disc pl-5 space-y-1">
          <li>Rank or average figures of different kinds together.</li>
          <li>Fill gaps with estimates, national averages or modelled values.</li>
          <li>Guess hospital locations: coordinates are shown only where the source publishes them.</li>
        </ul>
      </Section>
      <Section title="Departments without live data">
        <p>
          We also list emergency departments and urgent care centres whose operators publish no live wait. The list is
          built by a script from open data: a peer-reviewed national list of 24-hour emergency departments (McGaughey
          and Peters, 2024), Statistics Canada&apos;s Open Database of Healthcare Facilities, BC&apos;s emergency room
          and urgent care datasets, and Ontario&apos;s hospital locations, plus a short hand-checked list for children&apos;s
          and part-time departments. Departments from different sources are matched by name, town and location. Outside
          BC, part-time emergency departments are under-represented, and some listed departments may have reduced
          hours or temporary closures. These departments are marked &ldquo;No live data published&rdquo;.
        </p>
      </Section>
      <Section title="Limits">
        <p>
          Figures describe recent or predicted waits, usually for less urgent patients. Your own wait depends on your{" "}
          <Link href="/guides/triage-ctas-explained" className="text-[#12355B] underline">triage level</Link> and on how
          busy the department becomes. Pages are rebuilt periodically, so a figure can be older than the live source;
          the time of each reading is shown. {SITE_NAME} is not medical advice.
        </p>
      </Section>
    </ContentPage>
  );
}
