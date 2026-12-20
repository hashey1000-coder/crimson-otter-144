import type { Metadata } from "next";
import { SITE_NAME, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "ER Wait Times Canada does not set analytics, advertising or tracking cookies.",
  alternates: alternatesFor("/cookie-policy/"),
};

export default function CookiePolicyPage() {
  return (
    <ContentPage title="Cookie policy" crumb="Cookie policy">
      <Section title="We do not set tracking cookies">
        <p>
          {SITE_NAME} does not currently set analytics, advertising or tracking cookies. Your browser may cache files
          from the site to load it faster; that cache contains no personal information.
        </p>
      </Section>
      <Section title="Third-party services">
        <p>
          The map page loads map tiles from OpenStreetMap. These requests are subject to those services&apos; own
          policies.
        </p>
      </Section>
      <Section title="Changes">
        <p>If this changes, we will update this page and our privacy policy before any cookies are set.</p>
      </Section>
    </ContentPage>
  );
}
