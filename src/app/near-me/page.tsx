import { alternatesFor } from "@/lib/site";
import type { Metadata } from "next";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { NearMeClient } from "@/components/NearMeClient";
import { metricFor } from "@/lib/metrics";
import { PageTrust } from "@/components/PageTrust";

export const metadata: Metadata = {
  title: "ER Near Me: Emergency Departments by Distance",
  description:
    "Share your location to see nearby Canadian emergency departments and urgent care centres, sorted by distance, with the latest published wait where one exists.",
  alternates: alternatesFor("/near-me/"),
};

export default function NearMePage() {
  const allHospitals = getAllHospitalsWithWaits();

  const hospitals = allHospitals
    .filter((h) => h.lat !== null && h.lng !== null)
    .map((h) => ({
      id: h.id,
      name: h.name,
      slug: h.slug,
      city: h.city,
      region: h.region,
      type: h.type,
      wait_minutes: h.wait_minutes,
      wait_band: h.wait_band,
      patients_waiting: h.patients_waiting,
      metric_label: metricFor(h.metric).label,
      lat: h.lat!,
      lng: h.lng!,
    }));

  return (
    <>
      <NearMeClient hospitals={hospitals} />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-10">
        <PageTrust className="mt-0" />
      </div>
    </>
  );
}
