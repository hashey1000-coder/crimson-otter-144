import type { Metadata } from "next";
import { SITE_NAME, CONTACT_EMAIL, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact ER Wait Times Canada about errors, missing hospitals or data sources.",
  alternates: alternatesFor("/contact/"),
};

export default function ContactPage() {
  return (
    <ContentPage title="Contact" crumb="Contact">
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
        We cannot give medical advice or contact hospitals for you. In an emergency, call 911. For advice from a nurse,
        call your health line (811 in most provinces).
      </div>
      <Section title="Email">
        <p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#12355B] underline">{CONTACT_EMAIL}</a>
        </p>
        <p>
          Useful things to tell us: a wrong or missing hospital, a closed department, a new public source of wait
          figures, or a problem with the site. {SITE_NAME} is run by one person, so replies can take a few days.
        </p>
      </Section>
    </ContentPage>
  );
}
