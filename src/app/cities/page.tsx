import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import type { Metadata } from "next";
import { getCities, majorCities, getUnitsNearCity } from "@/lib/data/cities";
import { PROVINCES } from "@/lib/provinces";
import { PageTrust } from "@/components/PageTrust";

export const metadata: Metadata = {
  title: "ER Wait Times by City",
  description:
    "Emergency department and urgent care waits for Canadian cities: every department within 25 km, what each figure measures, and when it was read.",
  alternates: alternatesFor("/cities/"),
};

export default function CitiesPage() {
  const cities = getCities();
  const major = majorCities();
  const liveCount = new Map(cities.map((c) => [c.slug, getUnitsNearCity(c).filter((u) => u.wait_minutes !== null).length]));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo; Cities
      </nav>
      <h1 className="text-3xl font-bold text-gray-900">ER wait times by city</h1>
      <p className="text-gray-600 mt-3 max-w-3xl">
        Each city page lists every emergency department and urgent care centre within 25 km, with the latest published
        figure and what it measures. {cities.length} cities have a page; hospitals in smaller places are on their{" "}
        <Link href="/provinces" className="text-[#12355B] underline">province pages</Link>.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-gray-900">Largest cities</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {major.map((c) => (
            <li key={c.slug}>
              <Link href={`/cities/${c.slug}`} className="inline-block rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:border-[#12355B] hover:text-[#12355B]">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 space-y-10">
        {PROVINCES.map((p) => {
          const list = cities.filter((c) => c.region === p.name);
          if (list.length === 0) return null;
          return (
            <section key={p.code}>
              <h2 className="text-xl font-semibold text-gray-900">
                <Link href={`/provinces/${p.slug}`} className="hover:text-[#12355B]">{p.name}</Link>
              </h2>
              <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2 text-sm">
                {list.map((c) => {
                  const n = liveCount.get(c.slug) ?? 0;
                  return (
                    <li key={c.slug} className="flex items-baseline justify-between gap-2 border-b border-gray-100 py-1.5">
                      <Link href={`/cities/${c.slug}`} className="text-[#12355B] hover:underline">{c.name}</Link>
                      <span className={`text-xs ${n > 0 ? "text-green-700" : "text-gray-400"}`}>{n > 0 ? `${n} live` : "no live"}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <PageTrust />
    </div>
  );
}
