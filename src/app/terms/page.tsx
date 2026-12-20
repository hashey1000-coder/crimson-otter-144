import type { Metadata } from "next";
import { SITE_NAME, CONTACT_EMAIL, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms of use for ER Wait Times Canada.",
  alternates: alternatesFor("/terms/"),
};

export default function TermsPage() {
  return (
    <ContentPage title="Terms of use" crumb="Terms">
      <Section title="Using this site">
        <p>
          By using {SITE_NAME} you agree to these terms. The site is provided free of charge, &ldquo;as is&rdquo;, for
          general information only.
        </p>
      </Section>
      <Section title="No medical advice">
        <p>
          Nothing on this site is medical advice. In an emergency, call 911. See our medical disclaimer.
        </p>
      </Section>
      <Section title="Accuracy">
        <p>
          Wait figures come from third-party sources and may be delayed, incomplete or wrong. We make no guarantee that
          any figure is accurate or current, and the site may be unavailable at times.
        </p>
      </Section>
      <Section title="Third-party content">
        <p>
          Figures, names and trademarks belong to their publishers. Quebec stretcher occupancy data is used under CC BY
          4.0 (source: Ministère de la Santé et des Services sociaux du Québec). Links to other sites are provided for
          convenience; we are not responsible for their content.
        </p>
      </Section>
      <Section title="Liability">
        <p>
          To the extent permitted by law, we are not liable for any loss arising from use of the site or reliance on its
          content.
        </p>
      </Section>
      <Section title="Governing law">
        <p>
          These terms are governed by the laws applicable in Canada. Questions:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#12355B] underline">{CONTACT_EMAIL}</a>.
        </p>
      </Section>
    </ContentPage>
  );
}
