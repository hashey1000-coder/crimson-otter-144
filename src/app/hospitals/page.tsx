import { alternatesFor } from "@/lib/site";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { PageTrust } from "@/components/PageTrust";
import { HospitalsTable } from "@/components/HospitalsTable";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Canadian ERs and Urgent Care Centres: Wait Times",
  description:
    "Every emergency department and urgent care centre we list in Canada, with the latest published wait where one exists and what it measures.",
  alternates: alternatesFor("/hospitals/"),
};

export default function HospitalsPage() {
  const hospitals = getAllHospitalsWithWaits();
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <HospitalsTable hospitals={hospitals} />
      <PageTrust />
    </div>
  );
}
