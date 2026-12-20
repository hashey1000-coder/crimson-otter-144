import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHospitalsByRegion, getMetricGroups } from "@/lib/data/hospitals";
import { PROVINCES, provinceBySlug } from "@/lib/provinces";
import { metricFor } from "@/lib/metrics";
import { waitSeverity, severityDotColor, waitText, formatLocalTime } from "@/lib/utils";
import { PageTrust } from "@/components/PageTrust";
import { getCities } from "@/lib/data/cities";

export function generateStaticParams() {
  return PROVINCES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = provinceBySlug(slug);
  if (!p) return { title: "Province not found" };
  return {
    title: `${p.name} ER Wait Times`,
    description: `Emergency department and urgent care wait times in ${p.name}: what is published, by whom, and the latest figure for each department we list.`,
    alternates: alternatesFor(`/provinces/${p.slug}/`),
  };
}

export default async function ProvincePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const province = provinceBySlug(slug);
  if (!province) notFound();
  const hospitals = getHospitalsByRegion(province.name);
  const groups = getMetricGroups(hospitals);
  const noFigure = hospitals
    .filter((h) => h.wait_minutes === null)
    .sort((a, b) => (a.city ?? "").localeCompare(b.city ?? "") || a.name.localeCompare(b.name));
  const lastRead = hospitals
    .map((h) => h.scraped_at)
    .filter((t): t is string => !!t)
    .sort()
    .pop();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo;{" "}
        <Link href="/provinces" className="hover:text-gray-700">Provinces</Link> &rsaquo; {province.name}
      </nav>
      <h1 className="text-3xl font-bold text-gray-900">{province.name} ER wait times</h1>
      <p className="text-gray-600 mt-3 max-w-3xl leading-relaxed">{province.publishes}</p>
      <p className="text-sm text-gray-500 mt-2">
        {hospitals.length} departments listed · {hospitals.length - noFigure.length} with a live figure
        {lastRead && <> · last read {formatLocalTime(lastRead)}</>}
      </p>

      {groups.map((g) => {
        const m = metricFor(g.metric);
        return (
          <section key={g.metric} className="mt-10">
            <h2 className="text-xl font-semibold text-gray-900">{m.label}</h2>
            <p className="text-sm text-gray-600 mt-1 max-w-3xl">{m.explain}</p>
            <div className="mt-4 bg-white rounded-2xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3">Department</th>
                    <th className="text-left px-4 py-3">City</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-right px-4 py-3">{m.label}</th>
                  </tr>
                </thead>
                <tbody>
                  {g.hospitals.map((h) => (
                    <tr key={h.id} className="border-t border-gray-100">
                      <td className="px-4 py-3">
                        <Link href={`/hospitals/${h.slug}`} className="font-medium text-[#12355B] hover:underline">{h.name}</Link>
                        <div className="text-xs text-gray-500">{h.trust_name}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{h.city ?? "—"}</td>
                      <td className="px-4 py-3 text-gray-600">{h.type === "UCC" ? "Urgent care" : "ER"}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 font-semibold text-gray-900">
                          <span className={`w-2.5 h-2.5 rounded-full ${severityDotColor(waitSeverity(h.wait_minutes))}`} />
                          {waitText(h.wait_minutes!, h.wait_band)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {noFigure.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-gray-900">Departments without a live figure</h2>
          <p className="text-sm text-gray-600 mt-1 max-w-3xl">
            Either the operator does not publish a live wait, or its latest reading had no figure (for example, the
            centre was closed). We do not estimate missing figures.
          </p>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {noFigure.map((h) => (
              <li key={h.id}>
                <Link href={`/hospitals/${h.slug}`} className="block bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm">
                  <span className="font-medium text-gray-900">{h.name}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">
                    {h.city ?? "—"} · {h.metric === "none" ? "No live data published" : "No figure in latest reading"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(() => {
        const cities = getCities().filter((c) => c.region === province.name);
        if (cities.length === 0) return null;
        return (
          <section className="mt-10">
            <h2 className="text-xl font-semibold text-gray-900">Cities in {province.name}</h2>
            <p className="text-sm text-gray-600 mt-1">Every emergency department within 25 km of each city.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {cities.map((c) => (
                <li key={c.slug}>
                  <Link href={`/cities/${c.slug}`} className="inline-block rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:border-[#12355B] hover:text-[#12355B]">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      <PageTrust />
    </div>
  );
}
