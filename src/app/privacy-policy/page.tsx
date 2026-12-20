import type { Metadata } from "next";
import { SITE_NAME, SITE_URL, CONTACT_EMAIL, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How ER Wait Times Canada handles personal information, in line with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA).",
  alternates: alternatesFor("/privacy-policy/"),
};

export default function PrivacyPolicyPage() {
  return (
    <ContentPage
      title="Privacy policy"
      crumb="Privacy policy"
      intro={`This policy explains how ${SITE_NAME} (${SITE_URL}) handles personal information. We aim to follow the fair information principles of Canada's Personal Information Protection and Electronic Documents Act (PIPEDA).`}
    >
      <Section title="What we collect">
        <ul className="list-disc pl-5 space-y-1">
          <li>We do not require accounts and do not ask for your name, health information or health card number.</li>
          <li>We do not currently use analytics, advertising or tracking cookies.</li>
          <li>
            Our hosting provider may keep standard server logs (such as IP address, browser type and pages requested)
            for security and to keep the site running. These logs are not used to identify you.
          </li>
          <li>If you email us, we receive your email address and message and use them only to reply.</li>
        </ul>
      </Section>
      <Section title="Your location">
        <p>
          The &ldquo;near me&rdquo; feature asks your browser for your location only when you choose to use it. The
          calculation of nearby departments happens in your browser; your location is not sent to or stored by us.
        </p>
      </Section>
      <Section title="Third parties">
        <p>
          The map loads map tiles from OpenStreetMap and its library from a public content delivery network; those
          services receive your IP address as part of the request, under their own privacy policies.
        </p>
      </Section>
      <Section title="Retention, access and correction">
        <p>
          Emails are kept only as long as needed to deal with your message. Under PIPEDA you may ask what personal
          information we hold about you, and ask us to correct or delete it.
        </p>
      </Section>
      <Section title="Changes and contact">
        <p>
          If we add analytics or advertising, we will update this policy first. Questions or requests:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#12355B] underline">{CONTACT_EMAIL}</a>. If you are not
          satisfied with our response, you can contact the Office of the Privacy Commissioner of Canada.
        </p>
      </Section>
    </ContentPage>
  );
}
