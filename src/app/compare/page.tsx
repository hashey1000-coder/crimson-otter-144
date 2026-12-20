import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import { PageTrust } from "@/components/PageTrust";
import type { Metadata } from "next";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { CompareClient, type CompareHospital } from "@/components/CompareClient";
import { metricFor } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Compare Canadian ERs Side by Side",
  description:
    "Compare the latest published wait, what it measures, and department details for up to four Canadian emergency departments or urgent care centres.",
  alternates: alternatesFor("/compare/"),
};

export default function ComparePage() {
  const hospitals: CompareHospital[] = getAllHospitalsWithWaits().map((h) => ({
    slug: h.slug,
    name: h.name,
    city: h.city,
    region: h.region,
    type: h.type,
    wait_minutes: h.wait_minutes,
    wait_band: h.wait_band,
    metric: h.metric,
    metric_label: metricFor(h.metric).label,
    patients_waiting: h.patients_waiting,
    opening_hours: h.opening_hours,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">
          Home
        </Link>{" "}
        &rsaquo; Compare
      </nav>

      <h1 className="text-3xl font-bold text-gray-900">
        Compare emergency departments
      </h1>
      <p className="mt-2 text-gray-600 max-w-2xl">
        Add up to four departments to see their latest published figures and
        details side by side. Figures from different sources can measure
        different things, so we only highlight a &ldquo;shortest&rdquo; when
        they are the same kind of figure. Your selection is saved in the page
        link, so you can share the comparison.
      </p>

      <div className="mt-8">
        <CompareClient hospitals={hospitals} />
      </div>
      <PageTrust />
    </div>
  );
}
