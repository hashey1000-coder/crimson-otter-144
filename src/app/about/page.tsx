import Link from "next/link";
import type { Metadata } from "next";
import { SITE_NAME, CONTACT_EMAIL, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "About ER Wait Times Canada",
  description:
    "ER Wait Times Canada is an independent site that brings together emergency department wait figures published by Canadian health authorities and hospitals.",
  alternates: alternatesFor("/about/"),
};

export default function AboutPage() {
  return (
    <ContentPage
      title={`About ${SITE_NAME}`}
      crumb="About"
      intro={`${SITE_NAME} is an independent, free website that brings together the emergency department wait figures Canadian health authorities and hospitals already publish, so you can find them in one place.`}
    >
      <Section title="What we do">
        <p>
          Several provinces and hospitals publish live or near-live ER wait information, each on its own website and
          each measuring something slightly different. We read those public pages and open data feeds automatically
          (typically every 30 minutes), store the figures, and show them with a clear label of what each one measures
          and where it came from.
        </p>
        <p>
          We also list emergency departments that do not publish a live figure, so you can see what exists near you and
          that no live data is available, rather than nothing at all.
        </p>
      </Section>
      <Section title="What we do not do">
        <ul className="list-disc pl-5 space-y-1">
          <li>We do not estimate or invent wait times where a source publishes none.</li>
          <li>We do not combine different kinds of figure into one ranking or average.</li>
          <li>We do not give medical advice. In an emergency, call 911.</li>
        </ul>
      </Section>
      <Section title="Independence">
        <p>
          {SITE_NAME} is not affiliated with, endorsed by or funded by any government, health authority or hospital.
          Official names and figures belong to their publishers; see{" "}
          <Link href="/data-sources" className="text-[#12355B] underline">data sources</Link>.
        </p>
      </Section>
      <Section title="Language">
        <p>
          The site is in English. Quebec hospitals are listed under their official French names. A French version is
          planned.
        </p>
      </Section>
      <Section title="Contact">
        <p>
          Spotted an error or a missing hospital? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#12355B] underline">{CONTACT_EMAIL}</a>.
        </p>
      </Section>
    </ContentPage>
  );
}
