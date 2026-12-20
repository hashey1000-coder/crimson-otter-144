import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import { PageTrust } from "@/components/PageTrust";
import type { Metadata } from "next";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { HospitalsMap, type MapHospital } from "@/components/HospitalsMap";
import { metricFor } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Canada ER Wait Times Map",
  description:
    "A map of emergency departments and urgent care centres across Canada, coloured by the latest published wait where one exists.",
  alternates: alternatesFor("/map/"),
};

export default function MapPage() {
  const hospitals: MapHospital[] = getAllHospitalsWithWaits()
    .filter((h) => h.lat !== null && h.lng !== null)
    .map((h) => ({
      slug: h.slug,
      name: h.name,
      city: h.city,
      type: h.type,
      lat: h.lat as number,
      lng: h.lng as number,
      wait_minutes: h.wait_minutes,
      wait_band: h.wait_band,
      metric_label: metricFor(h.metric).label,
    }));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">
          Home
        </Link>{" "}
        &rsaquo; Map
      </nav>

      <h1 className="text-3xl font-bold text-gray-900">ER wait times map</h1>
      <p className="mt-2 text-gray-600 max-w-2xl">
        {hospitals.length} emergency departments and urgent care centres in every
        province and territory. Grey pins publish no live figure. Tap a pin for
        the latest figure and what it measures.
      </p>

      <div className="mt-8">
        <HospitalsMap hospitals={hospitals} />
      </div>

      <p className="mt-6 text-xs text-gray-400 max-w-2xl">
        Figures come from each health authority&apos;s own page. Colours are a
        rough guide only: sources measure different things. Map data &copy;
        OpenStreetMap contributors.
      </p>
      <PageTrust />
    </div>
  );
}
