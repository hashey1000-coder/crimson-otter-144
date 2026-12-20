import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import type { Metadata } from "next";
import { PageTrust } from "@/components/PageTrust";
import { SearchBar } from "@/components/SearchBar";
import { FAQ } from "@/components/FAQ";
import { Bars } from "@/components/WaitPatterns";
import { FAQ_ITEMS } from "@/lib/faq-data";
import {
  getAllHospitalsWithWaits,
  getMetricGroups,
  getBusynessByHour,
  provinceCoverage,
  type HospitalWithWait,
} from "@/lib/data/hospitals";
import { metricFor, RANGE_METRICS } from "@/lib/metrics";
import { tzForRegion } from "@/lib/provinces";
import { majorCities, getCities } from "@/lib/data/cities";
import { formatLocalTime, waitText, waitSeverity, severityDotColor, hourLabel } from "@/lib/utils";

export const metadata: Metadata = {
  alternates: alternatesFor("/"),
};

// Large, well-known departments with a live source, one or two per big city.
const POPULAR = [
  "toronto-general-hospital",
  "centre-hospitalier-de-luniversite-de-montreal",
  "foothills-medical-centre",
  "vancouver-general-hospital",
  "royal-alexandra-hospital",
  "health-sciences-centre-adult",
  "halifax-infirmary-qeii-health-sciences-centre",
  "brampton-civic-hospital",
  "sunnybrook-health-sciences-centre",
  "hopital-general-de-montreal",
];

const CHILDREN = /children|enfants|janeway|sainte-justine|pédiatr|pediatr/i;

const PROVINCE_TINT: Record<string, string> = {
  AB: "bg-sky-50", BC: "bg-emerald-50", MB: "bg-amber-50", NB: "bg-rose-50", NL: "bg-indigo-50", NS: "bg-cyan-50",
  ON: "bg-blue-50", PE: "bg-lime-50", QC: "bg-violet-50", SK: "bg-yellow-50", NT: "bg-slate-50", NU: "bg-slate-50", YT: "bg-slate-50",
};

function Eyebrow({ children, tone = "text-[#12355B]" }: { children: React.ReactNode; tone?: string }) {
  return <p className={`text-xs font-bold uppercase tracking-widest mb-1 ${tone}`}>{children}</p>;
}

function WaitPill({ h }: { h: HospitalWithWait }) {
  return (
    <span className="shrink-0 max-w-[11rem] inline-flex items-start justify-end gap-1.5 text-right text-sm font-semibold text-gray-900">
      <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${severityDotColor(waitSeverity(h.wait_minutes))}`} />
      <span>{waitText(h.wait_minutes!, h.wait_band)}</span>
    </span>
  );
}

function PopularCard({ h }: { h: HospitalWithWait }) {
  const m = metricFor(h.metric);
  const live = h.wait_minutes !== null;
  return (
    <Link
      href={`/hospitals/${h.slug}`}
      className="flex flex-col h-full rounded-2xl border border-gray-200 bg-white p-4 hover:shadow-md hover:-translate-y-0.5 transition-all"
    >
      <span className="text-xs text-gray-500">
        {h.city}
        {h.region ? `, ${h.region}` : ""}
      </span>
      <span className="mt-1 text-sm font-semibold text-gray-900 leading-tight">{h.name}</span>
      <span className="block mt-auto pt-3">
        <span className="block border-t border-gray-100 pt-3 text-[11px] text-gray-500 leading-snug">{m.label}</span>
        {live ? (
          <span className="mt-1 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${severityDotColor(waitSeverity(h.wait_minutes))}`} />
            <span className="text-lg font-bold text-gray-900">{waitText(h.wait_minutes!, h.wait_band)}</span>
          </span>
        ) : (
          <span className="mt-1 block text-sm text-gray-500">No figure in the latest reading</span>
        )}
        {live && h.scraped_at && (
          <span className="block text-[11px] text-gray-400 mt-0.5">Read {formatLocalTime(h.scraped_at, tzForRegion(h.region))}</span>
        )}
      </span>
    </Link>
  );
}

export default function HomePage() {
  const all = getAllHospitalsWithWaits();
  const live = all.filter((h) => h.wait_minutes !== null);
  const groups = getMetricGroups(all);
  const coverage = provinceCoverage(all);
  const busyness = getBusynessByHour();
  const latest = live
    .map((h) => h.scraped_at)
    .filter((t): t is string => !!t)
    .sort()
    .pop();
  const provincesLive = coverage.filter((c) => c.live > 0).length;
  const bySlug = new Map(all.map((h) => [h.slug, h]));
  const popular = POPULAR.map((s) => bySlug.get(s)).filter((h): h is HospitalWithWait => !!h);

  // Groups big enough to show "lowest" and "highest" honestly; adults' departments only.
  const ranked = groups
    .map((g) => ({ ...g, adult: g.hospitals.filter((h) => !CHILDREN.test(h.name) && (h.wait_minutes ?? 0) > 0) }))
    .filter((g) => g.adult.length >= 4);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  const hourLabels = Array.from({ length: 24 }, (_, i) => hourLabel(i));
  let quiet = -1, busy = -1;
  busyness?.byHour.forEach((v, i) => {
    if (v === null) return;
    if (quiet < 0 || v < (busyness.byHour[quiet] as number)) quiet = i;
    if (busy < 0 || v > (busyness.byHour[busy] as number)) busy = i;
  });

  return (
    <div className="space-y-16 pb-16">
      {/* Hero */}
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 md:py-20">
          <div className="flex flex-col md:flex-row md:items-center gap-8 md:gap-16">
            <div className="flex-1">
              <h1 className="text-3xl md:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
                ER Wait Times in Canada
                <br />
                <span className="text-[#C8102E]">Check Before You Go</span>
              </h1>
              <p className="mt-4 text-lg text-gray-600 max-w-2xl leading-relaxed">
                The latest emergency department and urgent care waits published by Canadian health authorities and
                hospitals, in one place.{" "}
                <strong className="text-gray-900">
                  {all.length} departments listed, {live.length} with a live figure
                </strong>{" "}
                across {provincesLive} provinces.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600">
                <span className="flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#12355B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
                  </svg>
                  Every figure links to its official source
                </span>
                <span className="flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#12355B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                  Refreshed every 30 minutes
                </span>
                <span className="flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#12355B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z" />
                    <path d="M6 6h.008v.008H6V6Z" />
                  </svg>
                  Labelled with what it measures
                </span>
              </div>

              <div className="mt-8 max-w-xl">
                <SearchBar />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-500">
                <span>
                  <strong className="text-gray-700">Data from:</strong> provincial and hospital dashboards
                </span>
                <span>
                  <strong className="text-gray-700">Last read:</strong> {latest ? formatLocalTime(latest) : "—"}
                </span>
                <Link href="#methodology" className="text-[#12355B] hover:underline">
                  Our approach
                </Link>
              </div>
            </div>

            <div className="hidden md:block flex-shrink-0 w-72 lg:w-80" aria-hidden="true">
              <svg viewBox="0 0 320 280" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto">
                <rect x="80" y="80" width="160" height="140" rx="8" fill="#EEF2F7" stroke="#12355B" strokeWidth="2" />
                <rect x="130" y="40" width="60" height="180" rx="4" fill="#F5F7FA" stroke="#12355B" strokeWidth="2" />
                <rect x="148" y="55" width="24" height="8" rx="2" fill="#C8102E" />
                <rect x="156" y="47" width="8" height="24" rx="2" fill="#C8102E" />
                <rect x="100" y="105" width="20" height="25" rx="3" fill="#CBD5E1" stroke="#12355B" strokeWidth="1" />
                <rect x="140" y="105" width="20" height="25" rx="3" fill="#CBD5E1" stroke="#12355B" strokeWidth="1" />
                <rect x="200" y="105" width="20" height="25" rx="3" fill="#CBD5E1" stroke="#12355B" strokeWidth="1" />
                <rect x="100" y="145" width="20" height="25" rx="3" fill="#CBD5E1" stroke="#12355B" strokeWidth="1" />
                <rect x="200" y="145" width="20" height="25" rx="3" fill="#CBD5E1" stroke="#12355B" strokeWidth="1" />
                <rect x="145" y="180" width="30" height="40" rx="4" fill="#12355B" />
                <text x="160" y="96" textAnchor="middle" fill="#12355B" fontSize="9" fontWeight="bold">EMERGENCY</text>
                <rect x="40" y="220" width="240" height="6" rx="3" fill="#12355B" opacity="0.15" />
                <rect x="20" y="100" width="44" height="54" rx="8" fill="#FFF" stroke="#12355B" strokeWidth="1.5" />
                <circle cx="42" cy="120" r="10" stroke="#12355B" strokeWidth="1.5" fill="none" />
                <line x1="42" y1="120" x2="42" y2="113" stroke="#12355B" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="42" y1="120" x2="47" y2="120" stroke="#12355B" strokeWidth="1.5" strokeLinecap="round" />
                <text x="42" y="146" textAnchor="middle" fill="#12355B" fontSize="8" fontWeight="bold">WAIT</text>
                <path d="M256 130 L266 130 L270 115 L276 145 L282 125 L286 130 L300 130" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <circle cx="270" cy="168" r="5" fill="#22C55E" />
                <circle cx="270" cy="183" r="5" fill="#F59E0B" />
                <circle cx="270" cy="198" r="5" fill="#EF4444" />
                <rect x="280" y="164" width="28" height="8" rx="2" fill="#E5E7EB" />
                <rect x="280" y="179" width="22" height="8" rx="2" fill="#E5E7EB" />
                <rect x="280" y="194" width="16" height="8" rx="2" fill="#E5E7EB" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="text-2xl font-bold text-gray-900">Find a Shorter Wait Near You</h2>
          <p className="mt-1 text-gray-600">Three quick steps to compare emergency departments by distance and latest figure.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: (
                <>
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                  <circle cx="12" cy="9" r="2.5" />
                </>
              ),
              title: "Search or share your location",
              desc: "Type a hospital or city, or let your browser find departments near you. Your location never leaves your device.",
            },
            {
              icon: <path d="M3 6h18M3 12h12M3 18h18" />,
              title: "Compare like with like",
              desc: "Each figure is labelled with what it measures, so you only compare departments that publish the same kind of number.",
            },
            {
              icon: <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />,
              title: "Check the details",
              desc: "Every hospital page has the source, when it was read, recent readings, address and the nearest alternatives.",
            },
          ].map((step, i) => (
            <div key={i} className="relative bg-white rounded-2xl border border-gray-200 p-6 text-center">
              <span className="absolute -top-3 left-6 bg-[#12355B] text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
                {i + 1}
              </span>
              <div className="flex justify-center mb-3 text-[#12355B]">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                  {step.icon}
                </svg>
              </div>
              <h3 className="font-semibold text-gray-900 mb-1">{step.title}</h3>
              <p className="text-sm text-gray-500">{step.desc}</p>
            </div>
          ))}
        </div>
        <div className="text-center mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/near-me"
            className="inline-flex items-center gap-2 rounded-xl bg-[#12355B] px-6 py-3 text-sm font-medium text-white hover:bg-[#0C2640] transition-colors shadow-sm"
          >
            Search by my location
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="M5 12h14m-7-7 7 7-7 7" />
            </svg>
          </Link>
          <Link href="/map" className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-medium text-gray-700 hover:border-[#12355B]">
            Open the map
          </Link>
        </div>
      </section>

      {/* Popular */}
      {popular.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-6">
            <div>
              <Eyebrow>Major hospitals</Eyebrow>
              <h2 className="text-2xl font-bold text-gray-900">Big-City Emergency Departments</h2>
              <p className="mt-1 text-gray-600 max-w-2xl">
                Large emergency departments in Canada&apos;s biggest cities. Each card names the measure its source
                publishes.
              </p>
            </div>
            <Link href="/hospitals" className="hidden sm:flex text-sm font-semibold text-[#12355B] hover:underline whitespace-nowrap">
              All departments &rarr;
            </Link>
          </div>
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1 md:grid md:grid-cols-3 md:overflow-visible lg:grid-cols-5">
            {popular.map((h) => (
              <div key={h.id} className="snap-start shrink-0 w-[78%] sm:w-[45%] md:w-auto">
                <PopularCard h={h} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Right now, by measure */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Eyebrow>Right now</Eyebrow>
          <h2 className="text-2xl font-bold text-gray-900">Lowest and Highest Figures, by Measure</h2>
          <p className="mt-1 text-gray-600 max-w-3xl">
            Sources measure different things, so we only rank departments against others that publish the same
            measure. Children&apos;s emergency departments are left out of these lists.{" "}
            <Link href="/guides/understanding-er-wait-figures" className="text-[#12355B] underline">
              Why figures differ
            </Link>
            .
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {ranked.map((g) => {
            const m = metricFor(g.metric);
            const asc = [...g.adult].sort((a, b) => a.wait_minutes! - b.wait_minutes!);
            const low = asc.slice(0, 3);
            const high = asc.slice(-3).reverse().filter((h) => !low.includes(h));
            const regions = [...new Set(g.adult.map((h) => h.region))];
            return (
              <div key={g.metric} className="bg-white rounded-2xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900">{m.label}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {g.adult.length} departments · {regions.join(", ")}
                  {RANGE_METRICS.has(g.metric) ? " · ranked by the top of each range" : ""}
                </p>
                <div className={`mt-3 grid grid-cols-1 gap-4 ${RANGE_METRICS.has(g.metric) ? "" : "sm:grid-cols-2"}`}>
                  {[
                    { label: "Lowest", tone: "text-green-700", list: low },
                    { label: "Highest", tone: "text-red-700", list: high },
                  ].map((col) => (
                    <div key={col.label}>
                      <p className={`text-[11px] font-bold uppercase tracking-wider ${col.tone}`}>{col.label}</p>
                      <ul className="mt-1 divide-y divide-gray-100">
                        {col.list.map((h) => (
                          <li key={h.id} className="py-2 flex items-start justify-between gap-3">
                            <Link href={`/hospitals/${h.slug}`} className="min-w-0 text-sm text-[#12355B] hover:underline leading-tight">
                              {h.name}
                              <span className="block text-xs text-gray-500">{h.city}</span>
                            </Link>
                            <WaitPill h={h} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/hospitals" className="rounded-xl bg-[#12355B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0C2640]">
            All {all.length} departments
          </Link>
          <Link href="/compare" className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:border-[#12355B]">
            Compare hospitals
          </Link>
        </div>
      </section>

      {/* Provinces */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Eyebrow>Explore by area</Eyebrow>
          <h2 className="text-2xl font-bold text-gray-900">ER Waits by Province and Territory</h2>
          <p className="mt-1 text-gray-600">Coverage depends on what each province publishes. Open one to see every department.</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {coverage.map(({ province: p, listed, live: n }) => {
            const pct = listed > 0 ? Math.round((n / listed) * 100) : 0;
            return (
              <Link
                key={p.code}
                href={`/provinces/${p.slug}`}
                className={`group rounded-xl border border-gray-200 ${PROVINCE_TINT[p.code] ?? "bg-gray-50"} p-5 hover:shadow-md hover:-translate-y-0.5 transition-all`}
              >
                <span className="inline-flex items-center justify-center rounded-md bg-white border border-gray-200 px-2 py-0.5 text-xs font-bold text-[#12355B]">
                  {p.code}
                </span>
                <h3 className="mt-2 font-semibold text-gray-900 group-hover:text-[#12355B] transition-colors">{p.name}</h3>
                <p className={`text-sm mt-1 ${n > 0 ? "text-gray-700" : "text-gray-500"}`}>
                  {n > 0 ? `${n} live of ${listed}` : `${listed} listed · no live figures`}
                </p>
                <span className="mt-3 block h-1.5 rounded-full bg-white/80 overflow-hidden" aria-hidden="true">
                  <span className="block h-full rounded-full bg-[#12355B]" style={{ width: `${pct}%` }} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Cities */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <h3 className="font-semibold text-gray-900">ER wait times by city</h3>
          <p className="text-sm text-gray-600 mt-1 mb-4">Every emergency department within 25 km of the city, with the latest figures.</p>
          <ul className="flex flex-wrap gap-2">
            {majorCities().map((c) => (
              <li key={c.slug}>
                <Link href={`/cities/${c.slug}`} className="inline-block rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-700 hover:border-[#12355B] hover:text-[#12355B] transition-colors">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/cities" className="inline-block rounded-full bg-[#12355B] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0C2640]">
                All {getCities().length} cities &rarr;
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* Timing */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8">
          <div className="mb-6">
            <Eyebrow>Timing matters</Eyebrow>
            <h2 className="text-2xl font-bold text-gray-900">When Are Emergency Departments Busiest?</h2>
            {busyness ? (
              <p className="mt-1 text-gray-600 max-w-3xl">
                Across the departments we track, published waits are usually lowest around{" "}
                <strong>{hourLabels[quiet]}</strong> and highest around <strong>{hourLabels[busy]}</strong> local time.
                Each bar compares that hour with each department&apos;s own average (100 = average), from{" "}
                {busyness.readingCount.toLocaleString("en-CA")} readings at {busyness.departments} departments over{" "}
                {busyness.daysCovered} days.
              </p>
            ) : (
              <p className="mt-1 text-gray-600 max-w-3xl">
                Emergency departments are usually quietest overnight and in the early morning, and busiest from late
                morning into the evening. Once we have stored enough readings, this section will show the pattern
                across the departments we track, hour by hour.
              </p>
            )}
          </div>
          {busyness && (
            <Bars
              values={busyness.byHour}
              labels={hourLabels}
              showLabel={(i) => i % 3 === 0}
              minMax={120}
              baseline={100}
              color={(v) => (v < 95 ? "#16a34a" : v <= 105 ? "#94a3b8" : "#dc2626")}
              title={(l, v) => `${l}: ${v} (100 = average)`}
              ariaLabel={`Relative busyness by hour of day. Lowest around ${hourLabels[quiet]}, highest around ${hourLabels[busy]}.`}
            />
          )}
          <p className="mt-4 text-xs text-gray-500">
            Patterns are only a guide. Never delay emergency care to wait for a quieter time.
          </p>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <Link href="/guides/triage-ctas-explained" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#12355B] hover:underline">
              Why the sickest patients are seen first: how triage works
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path d="M5 12h14m-7-7 7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* Approach */}
      <section id="methodology" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8">
          <div className="mb-6">
            <Eyebrow>Our approach</Eyebrow>
            <h2 className="text-2xl font-bold text-gray-900">Where the Numbers Come From</h2>
            <p className="mt-1 text-gray-600">Every figure is traceable, timestamped and labelled so you can judge it yourself.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gray-50 rounded-xl p-5">
              <h3 className="font-semibold text-gray-900 mb-2">Straight from the source</h3>
              <p className="text-sm text-gray-600">
                We read the same public pages and dashboards that health authorities and hospitals publish for their
                own patients, about every 30 minutes. We never estimate a wait for a hospital that does not publish
                one.
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl p-5">
              <h3 className="font-semibold text-gray-900 mb-2">Labelled and timestamped</h3>
              <p className="text-sm text-gray-600">
                A wait to see a doctor, a 90th-percentile wait and a total visit length are different things. Each
                figure says which it is and when we read it, and figures go blank after two hours without an update.
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl p-5">
              <h3 className="font-semibold text-gray-900 mb-2">Independent</h3>
              <p className="text-sm text-gray-600">
                This is a private project with no affiliation with any government, health authority or hospital.
                Every hospital page links to the original source so you can check it.{" "}
                <Link href="/data-sources" className="text-[#12355B] underline">
                  See all data sources
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Guides */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Eyebrow>Guides</Eyebrow>
          <h2 className="text-2xl font-bold text-gray-900">Choosing the Right Care</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { href: "/guides/er-or-walk-in-clinic", t: "ER, urgent care or walk-in clinic?", d: "When to call 911, go to an ER, or use another service." },
            { href: "/guides/triage-ctas-explained", t: "How ER triage works", d: "The five CTAS levels and why the sickest are seen first." },
            { href: "/guides/health-lines-by-province", t: "Health lines by province", d: "Free nurse advice, usually on 811. Services differ by province." },
            { href: "/guides/understanding-er-wait-figures", t: "Understanding wait figures", d: "What each published number means, and why they can't be ranked together." },
          ].map((g) => (
            <Link key={g.href} href={g.href} className="bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-md transition-shadow">
              <h3 className="font-semibold text-gray-900">{g.t}</h3>
              <p className="text-sm text-gray-600 mt-1">{g.d}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <Eyebrow>Common questions</Eyebrow>
            <h2 className="text-2xl font-bold text-gray-900">Quick Answers About ER Waits</h2>
          </div>
          <Link href="/faq" className="hidden sm:flex text-sm font-semibold text-[#12355B] hover:underline whitespace-nowrap">
            All questions &rarr;
          </Link>
        </div>
        <FAQ />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      </section>

      {/* Emergency */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-red-50 border border-red-200 p-8 flex flex-col md:flex-row items-center gap-6">
          <svg viewBox="0 0 80 80" className="w-16 h-16 flex-shrink-0" fill="none" aria-hidden="true">
            <circle cx="40" cy="40" r="38" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
            <rect x="28" y="24" width="24" height="8" rx="2" fill="#DC2626" />
            <rect x="36" y="16" width="8" height="24" rx="2" fill="#DC2626" />
            <text x="40" y="58" textAnchor="middle" fill="#DC2626" fontSize="14" fontWeight="bold">911</text>
          </svg>
          <div className="text-center md:text-left">
            <h2 className="text-xl font-bold text-red-900">Emergency? Don&apos;t check wait times. Call 911.</h2>
            <p className="mt-2 text-red-800 max-w-2xl">
              Chest pain, signs of stroke, severe bleeding, difficulty breathing or a serious injury need emergency care
              now, whatever the posted wait. For advice on anything less urgent, call your province&apos;s health line
              (811 in most provinces):{" "}
              <Link href="/guides/health-lines-by-province" className="underline font-medium">
                see the list
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <PageTrust className="mt-0" />
      </div>
    </div>
  );
}
