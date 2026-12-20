import type { Metadata } from "next";
import { SITE_NAME, CONTACT_EMAIL, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Editorial Policy",
  description: "How ER Wait Times Canada writes, checks and corrects its guides and data pages.",
  alternates: alternatesFor("/editorial-policy/"),
};

export default function EditorialPolicyPage() {
  return (
    <ContentPage title="Editorial policy" crumb="Editorial policy">
      <Section title="Data pages">
        <p>
          Wait figures are collected automatically from the public sources listed on our data sources page and shown
          as published, labelled with what they measure and when they were read. We do not edit, estimate or rank
          figures of different kinds together.
        </p>
      </Section>
      <Section title="Guides">
        <p>
          Our guides give general information about using emergency care in Canada. They are written from public
          sources such as provincial health websites and the Canadian Triage and Acuity Scale. They have not been
          reviewed by a clinician, and they are not medical advice. We avoid statistics unless the source is named.
        </p>
      </Section>
      <Section title="Corrections">
        <p>
          If you find an error, email <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#12355B] underline">{CONTACT_EMAIL}</a>.
          We correct factual errors promptly and update the review date.
        </p>
      </Section>
      <Section title="Independence">
        <p>
          {SITE_NAME} is independent. No health authority, hospital or advertiser influences which figures we show or
          how we describe them.
        </p>
      </Section>
    </ContentPage>
  );
}
