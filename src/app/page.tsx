import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import type { Metadata } from "next";
import { PageTrust } from "@/components/PageTrust";
import { SearchBar } from "@/components/SearchBar";
import { FAQ } from "@/components/FAQ";
import { FAQ_ITEMS } from "@/lib/faq-data";
import { getAllHospitalsWithWaits, getMetricGroups } from "@/lib/data/hospitals";
import { PROVINCES } from "@/lib/provinces";
import { metricFor } from "@/lib/metrics";
import { formatLocalTime, waitText, waitSeverity, severityDotColor } from "@/lib/utils";

export const metadata: Metadata = {
  alternates: alternatesFor("/"),
};

export default function HomePage() {
  const all = getAllHospitalsWithWaits();
  const live = all.filter((h) => h.wait_minutes !== null);
  const groups = getMetricGroups(all);
  const latest = live
    .map((h) => h.scraped_at)
    .filter((t): t is string => !!t)
    .sort()
    .pop();

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <div className="space-y-14 pb-16">
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <h1 className="text-3xl md:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
            ER wait times across Canada
          </h1>
          <p className="mt-4 text-lg text-gray-600 max-w-3xl leading-relaxed">
            The latest emergency department and urgent care wait figures published by Canadian health authorities and
            hospitals, in one place.{" "}
            <strong className="text-gray-900">
              {all.length} departments listed, {live.length} with a live figure
            </strong>
            {latest && <> (last read {formatLocalTime(latest)})</>}. Each figure is labelled with what it measures.
          </p>
          <div className="mt-8 max-w-xl">
            <SearchBar />
          </div>
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 max-w-3xl">
            <strong>Emergency? Call 911.</strong> Do not delay emergency care because of a posted wait. For advice from
            a nurse, call your province&apos;s health line (811 in most provinces).
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">By province and territory</h2>
        <p className="text-gray-600 mt-1">Coverage depends entirely on what each province publishes.</p>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {PROVINCES.map((p) => {
            const list = all.filter((h) => h.region === p.name);
            const n = list.filter((h) => h.wait_minutes !== null).length;
            return (
              <Link
                key={p.code}
                href={`/provinces/${p.slug}`}
                className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow"
              >
                <span className="block font-semibold text-gray-900">{p.name}</span>
                <span className={`block text-xs mt-1 ${n > 0 ? "text-green-700" : "text-gray-500"}`}>
                  {n > 0 ? `${n} live of ${list.length}` : `${list.length} listed · no live figures`}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">Latest figures, grouped by what they measure</h2>
        <p className="text-gray-600 mt-1 max-w-3xl">
          Sources measure different things, so we never put them in one ranking. Shortest figures within each group are
          shown first.{" "}
          <Link href="/guides/understanding-er-wait-figures" className="text-[#12355B] underline">
            Why figures differ
          </Link>
          .
        </p>
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {groups.map((g) => {
            const m = metricFor(g.metric);
            const top = [...g.hospitals].sort((a, b) => a.wait_minutes! - b.wait_minutes!).slice(0, 5);
            return (
              <div key={g.metric} className="bg-white rounded-2xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900">{m.label}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {g.hospitals.length} departments · {[...new Set(g.hospitals.map((h) => h.region))].join(", ")}
                </p>
                <ul className="mt-3 divide-y divide-gray-100">
                  {top.map((h) => (
                    <li key={h.id} className="py-2 flex items-center justify-between gap-3">
                      <Link href={`/hospitals/${h.slug}`} className="text-sm text-[#12355B] hover:underline">
                        {h.name}
                        <span className="block text-xs text-gray-500">{h.city}</span>
                      </Link>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900 whitespace-nowrap">
                        <span className={`w-2 h-2 rounded-full ${severityDotColor(waitSeverity(h.wait_minutes))}`} />
                        {waitText(h.wait_minutes!, h.wait_band)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/hospitals" className="rounded-xl bg-[#12355B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0C2640]">
            All departments
          </Link>
          <Link href="/map" className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700">
            Map
          </Link>
          <Link href="/near-me" className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700">
            Near me
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { href: "/guides/er-or-walk-in-clinic", t: "ER, urgent care or walk-in clinic?", d: "When to call 911, go to an ER, or use another service." },
          { href: "/guides/triage-ctas-explained", t: "How ER triage works", d: "The five CTAS levels and why the sickest are seen first." },
          { href: "/guides/health-lines-by-province", t: "Health lines by province", d: "Free nurse advice, usually on 811. Services differ by province." },
        ].map((g) => (
          <Link key={g.href} href={g.href} className="bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-md transition-shadow">
            <h3 className="font-semibold text-gray-900">{g.t}</h3>
            <p className="text-sm text-gray-600 mt-1">{g.d}</p>
          </Link>
        ))}
      </section>

      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently asked questions</h2>
        <FAQ />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <PageTrust />
      </div>
    </div>
  );
}
