import type { Metadata } from "next";
import { SITE_NAME, alternatesFor } from "@/lib/site";
import { ContentPage, Section } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Medical Disclaimer",
  description: "ER Wait Times Canada provides general information only. It is not medical advice. In an emergency, call 911.",
  alternates: alternatesFor("/medical-disclaimer/"),
};

export default function MedicalDisclaimerPage() {
  return (
    <ContentPage title="Medical disclaimer" crumb="Medical disclaimer">
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
        <strong>In an emergency, call 911</strong> (or your local emergency number). Never delay emergency care
        because of a wait figure on this or any other website.
      </div>
      <Section title="Not medical advice">
        <p>
          {SITE_NAME} provides general information only. It does not diagnose, treat or advise on any medical
          condition, and it is not a substitute for a doctor, nurse, pharmacist or other qualified health professional.
          For advice from a nurse, call your province&apos;s health line (811 in most provinces).
        </p>
      </Section>
      <Section title="Wait figures">
        <p>
          Figures come from third-party sources, may be out of date or inaccurate, and describe recent or predicted
          waits, usually for less urgent patients. Emergency departments see patients in order of medical need, so your
          wait may be very different. Departments can also close temporarily or divert patients.
        </p>
      </Section>
      <Section title="No relationship">
        <p>Using this site does not create a patient relationship with us or with any hospital.</p>
      </Section>
    </ContentPage>
  );
}
