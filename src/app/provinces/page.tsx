import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import type { Metadata } from "next";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { PROVINCES } from "@/lib/provinces";
import { PageTrust } from "@/components/PageTrust";

export const metadata: Metadata = {
  title: "ER Wait Times by Province and Territory",
  description:
    "Which Canadian provinces and territories publish live emergency department wait times, what each one measures, and every ER we list in each.",
  alternates: alternatesFor("/provinces/"),
};

export default function ProvincesPage() {
  const all = getAllHospitalsWithWaits();
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold text-gray-900">ER wait times by province and territory</h1>
      <p className="text-gray-600 mt-3 max-w-3xl">
        Canada has no national live ER wait system. Each province, health authority or hospital decides whether to
        publish, and what to publish. Here is what each one offers and how many departments we can show live.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-8">
        {PROVINCES.map((p) => {
          const list = all.filter((h) => h.region === p.name);
          const live = list.filter((h) => h.wait_minutes !== null).length;
          return (
            <Link
              key={p.code}
              href={`/provinces/${p.slug}`}
              className="block bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold text-gray-900">{p.name}</h2>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${live > 0 ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                  {live} of {list.length} listed with a live figure
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">{p.publishes}</p>
            </Link>
          );
        })}
      </div>
      <PageTrust />
    </div>
  );
}
