import { alternatesFor, SITE_URL } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getCities,
  getCityBySlug,
  getUnitsNearCity,
  getNearbyCities,
  nearestLive,
  isChildrens,
  CITY_RADIUS_KM,
  type CityUnit,
} from "@/lib/data/cities";
import { getBusynessByHour } from "@/lib/data/hospitals";
import { metricFor, RANGE_METRICS } from "@/lib/metrics";
import { tzForRegion } from "@/lib/provinces";
import { formatLocalTime, waitText, waitSeverity, severityDotColor, hourLabel } from "@/lib/utils";
import { Bars } from "@/components/WaitPatterns";
import { PageTrust } from "@/components/PageTrust";

export function generateStaticParams() {
  return getCities().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const city = getCityBySlug(slug);
  if (!city) return { title: "City not found" };
  const units = getUnitsNearCity(city);
  const live = units.filter((u) => u.wait_minutes !== null).length;
  return {
    title: `${city.name} ER Wait Times${live > 0 ? ": Live Emergency Department Waits" : ""}`,
    description:
      live > 0
        ? `Latest published ER and urgent care waits for ${units.length} departments in and around ${city.name}, ${city.region}: what each figure measures, distances, and when it was read.`
        : `Emergency departments in and around ${city.name}, ${city.region}, with distances and the nearest hospitals that publish a live wait.`,
    alternates: alternatesFor(`/cities/${slug}/`),
  };
}

function km(n: number): string {
  return n < 1 ? "under 1 km" : `${n.toFixed(n < 10 ? 1 : 0)} km`;
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const city = getCityBySlug(slug);
  if (!city) notFound();

  const province = city.province;
  const tz = tzForRegion(city.region);
  const units = getUnitsNearCity(city);
  const live = units.filter((u) => u.wait_minutes !== null);
  const adultsLive = live.filter((u) => !isChildrens(u) && (u.wait_minutes ?? 0) > 0);
  const own = units.filter((u) => u.inCity);
  const uccs = units.filter((u) => u.type === "UCC");
  const nearbyCities = getNearbyCities(city);
  const fallback = live.length === 0 ? nearestLive(city, new Set(units.map((u) => u.id))) : null;
  const latest = live.map((u) => u.scraped_at).filter((t): t is string => !!t).sort().pop();
  const busy = getBusynessByHour(28, { ids: new Set(units.map((u) => u.id)), minDepartments: 1, minPerHour: 6 });

  // Lowest per measure: only departments publishing the same measure are compared.
  const byMetric = new Map<string, CityUnit[]>();
  for (const u of adultsLive) byMetric.set(u.metric, [...(byMetric.get(u.metric) ?? []), u]);
  const lowest = [...byMetric.entries()]
    .map(([metric, list]) => ({ metric, list: [...list].sort((a, b) => a.wait_minutes! - b.wait_minutes!) }))
    .sort((a, b) => b.list.length - a.list.length);

  const hourLabels = Array.from({ length: 24 }, (_, i) => hourLabel(i));
  let quiet = -1, peak = -1;
  busy?.byHour.forEach((v, i) => {
    if (v === null) return;
    if (quiet < 0 || v < (busy.byHour[quiet] as number)) quiet = i;
    if (peak < 0 || v > (busy.byHour[peak] as number)) peak = i;
  });

  const healthLine = province?.healthLine ?? "your provincial health line";
  const faqs: { q: string; a: string }[] = [
    {
      q: `What are the ER wait times in ${city.name} right now?`,
      a:
        live.length > 0
          ? `${live.length} of the ${units.length} departments we list within ${CITY_RADIUS_KM} km of ${city.name} published a figure in the latest reading${latest ? ` (${formatLocalTime(latest, tz)})` : ""}. ${lowest
              .slice(0, 2)
              .map((g) => `For "${metricFor(g.metric).label.toLowerCase()}", the lowest is ${g.list[0].name} at ${waitText(g.list[0].wait_minutes!, g.list[0].wait_band)}.`)
              .join(" ")} Sources measure different things, so compare only figures of the same type.`
          : `None of the departments near ${city.name} publish a live wait that we can read. ${province?.publishes ?? ""}`.trim(),
    },
    {
      q: `Which ER in ${city.name} has the shortest wait?`,
      a:
        lowest.length > 0
          ? `It depends on what each hospital measures. ${lowest
              .map((g) => `Among departments publishing "${metricFor(g.metric).label.toLowerCase()}", ${g.list[0].name} is lowest right now (${waitText(g.list[0].wait_minutes!, g.list[0].wait_band)}).`)
              .join(" ")} Patients are triaged, so the most urgent are seen first wherever you go. For anything life-threatening, call 911 or go to the nearest emergency department.`
          : `We can't say, because no department near ${city.name} publishes a live wait. For advice on where to go, use the nurse advice line (${healthLine}). In an emergency, call 911.`,
    },
    {
      q: `How many emergency departments are there near ${city.name}?`,
      a: `We list ${units.length} emergency departments and urgent care centres within ${CITY_RADIUS_KM} km of ${city.name}${own.length > 0 ? `, ${own.length} of them in ${city.name} itself` : ""}: ${units
        .slice(0, 6)
        .map((u) => u.name)
        .join(", ")}${units.length > 6 ? ` and ${units.length - 6} more` : ""}.`,
    },
    {
      q: `Is there an urgent care centre near ${city.name}?`,
      a:
        uccs.length > 0
          ? `Yes. ${uccs.map((u) => `${u.name} (${km(u.km)})`).join(", ")} ${uccs.length === 1 ? "is an urgent care centre" : "are urgent care centres"}, for problems that need same-day care but are not life-threatening.`
          : `We don't list an urgent care centre within ${CITY_RADIUS_KM} km of ${city.name}. For minor problems, a walk-in clinic or a pharmacist may help, and the nurse advice line can point you to the right place (${healthLine}).`,
    },
    {
      q: `Where can I get medical advice in ${city.name} without going to the ER?`,
      a: `${province ? `In ${province.name}: ${healthLine}.` : "Call your provincial health line."} A registered nurse can tell you whether you need an emergency department, a clinic or home care. In an emergency, call 911.`,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo;{" "}
        <Link href="/cities" className="hover:text-gray-700">Cities</Link> &rsaquo;{" "}
        {province && (
          <>
            <Link href={`/provinces/${province.slug}`} className="hover:text-gray-700">{province.name}</Link> &rsaquo;{" "}
          </>
        )}
        {city.name}
      </nav>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900">{city.name} ER Wait Times</h1>
        <p className="mt-3 text-gray-600 max-w-3xl leading-relaxed">
          {units.length} emergency {units.length === 1 ? "department" : "departments"} and urgent care centres within{" "}
          {CITY_RADIUS_KM} km of {city.name}, {city.region}.{" "}
          <strong className="text-gray-900">
            {live.length > 0 ? `${live.length} published a live figure in the latest reading` : "None publishes a live wait we can read"}
          </strong>
          {latest && <> (read {formatLocalTime(latest, tz)})</>}. Each figure is labelled with what it measures.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/near-me" className="inline-flex items-center rounded-xl bg-[#12355B] px-4 py-2 text-sm font-medium text-white hover:bg-[#0C2640]">
            Find by my location
          </Link>
          {units.length > 1 && (
            <Link
              href={`/compare/?h=${units.slice(0, 4).map((u) => u.slug).join(",")}`}
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-[#12355B]"
            >
              Compare the nearest
            </Link>
          )}
          <Link href="/map" className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-[#12355B]">
            Map
          </Link>
        </div>
        <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <strong>Emergency? Call 911.</strong> Don&apos;t delay emergency care because of a posted wait. Nurse advice:{" "}
          {healthLine}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8 min-w-0">
          {lowest.length > 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900">Lowest figure right now, by measure</h2>
              <p className="text-sm text-gray-600 mt-1">
                Only departments that publish the same measure are compared. Children&apos;s emergency departments are left out.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {lowest.map((g) => {
                  const u = g.list[0];
                  return (
                    <Link key={g.metric} href={`/hospitals/${u.slug}`} className="rounded-xl border border-gray-100 bg-gray-50 p-4 hover:border-gray-200 hover:shadow-sm transition-all">
                      <span className="block text-[11px] text-gray-500">{metricFor(g.metric).label}{g.list.length > 1 ? ` · lowest of ${g.list.length}` : ""}</span>
                      <span className="mt-1 block text-sm font-semibold text-gray-900">{u.name}</span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${severityDotColor(waitSeverity(u.wait_minutes))}`} />
                        <span className="text-lg font-bold text-gray-900">{waitText(u.wait_minutes!, u.wait_band)}</span>
                        <span className="text-xs text-gray-500">· {km(u.km)}</span>
                      </span>
                      {RANGE_METRICS.has(g.metric) && <span className="block text-[11px] text-gray-400 mt-0.5">Ranked by the top of each range</span>}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900">Emergency departments near {city.name}</h2>
            <p className="text-sm text-gray-600 mt-1">Closest to the city centre first. Distances are straight-line.</p>
            <ul className="mt-4 divide-y divide-gray-100">
              {units.map((u) => {
                const m = metricFor(u.metric);
                return (
                  <li key={u.id} className="py-4">
                    <Link href={`/hospitals/${u.slug}`} className="flex items-start justify-between gap-4 group">
                      <span className="min-w-0">
                        <span className="block text-xs text-gray-500">
                          {km(u.km)}
                          {u.city && !u.inCity ? ` · ${u.city}` : ""}
                        </span>
                        <span className="block font-medium text-gray-900 group-hover:text-[#12355B] group-hover:underline">{u.name}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className={`px-1.5 py-0.5 rounded font-medium ${u.type === "UCC" ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700"}`}>
                            {u.type === "UCC" ? "Urgent care" : "Emergency"}
                          </span>
                          {isChildrens(u) && <span className="px-1.5 py-0.5 rounded font-medium bg-amber-50 text-amber-700">Children</span>}
                          <span className="text-gray-500">{u.metric === "none" ? "No live data published" : m.label}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-right max-w-[11rem]">
                        {u.wait_minutes !== null ? (
                          <>
                            <span className="inline-flex items-start justify-end gap-1.5 font-semibold text-gray-900">
                              <span className={`mt-2 w-2 h-2 shrink-0 rounded-full ${severityDotColor(waitSeverity(u.wait_minutes))}`} />
                              <span>{waitText(u.wait_minutes, u.wait_band)}</span>
                            </span>
                            {u.scraped_at && <span className="block text-[11px] text-gray-400">{formatLocalTime(u.scraped_at, tz)}</span>}
                          </>
                        ) : (
                          <span className="text-sm text-gray-400">{u.metric === "none" ? "—" : "No figure now"}</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          {live.length === 0 && (
            <section className="bg-amber-50 rounded-2xl border border-amber-200 p-6 text-sm text-amber-900 leading-relaxed">
              <h2 className="text-lg font-semibold mb-2">No live waits are published near {city.name}</h2>
              <p>{province?.publishes}</p>
              {fallback && (
                <p className="mt-2">
                  The nearest department that publishes a live figure is{" "}
                  <Link href={`/hospitals/${fallback.slug}`} className="underline font-medium">{fallback.name}</Link>, about{" "}
                  {km(fallback.km)} away. Only travel further if your problem is not urgent and you have checked first.
                </p>
              )}
            </section>
          )}

          {busy && quiet >= 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900">When are ERs near {city.name} busiest?</h2>
              <p className="text-sm text-gray-600 mt-1">
                Published waits near {city.name} have usually been lowest around <strong>{hourLabels[quiet]}</strong> and
                highest around <strong>{hourLabels[peak]}</strong>. Each bar compares that hour with each department&apos;s own
                average (100 = average), from {busy.readingCount.toLocaleString("en-CA")} readings at {busy.departments}{" "}
                {busy.departments === 1 ? "department" : "departments"} over {busy.daysCovered} days.
              </p>
              <div className="mt-4">
                <Bars
                  values={busy.byHour}
                  labels={hourLabels}
                  showLabel={(i) => i % 3 === 0}
                  minMax={120}
                  baseline={100}
                  color={(v) => (v < 95 ? "#16a34a" : v <= 105 ? "#94a3b8" : "#dc2626")}
                  title={(l, v) => `${l}: ${v} (100 = average)`}
                  ariaLabel={`Relative busyness near ${city.name} by hour. Lowest around ${hourLabels[quiet]}, highest around ${hourLabels[peak]}.`}
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">Only a guide. Never delay emergency care to wait for a quieter time.</p>
            </section>
          )}

          <section className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-600 leading-relaxed">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Where to go near {city.name}</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Call 911</strong> for chest pain, signs of stroke, severe bleeding, difficulty breathing or a serious injury.</li>
              <li><strong>Emergency department</strong> for anything that could be serious and can&apos;t wait. You will be triaged on arrival.</li>
              {uccs.length > 0 && (
                <li>
                  <strong>Urgent care centre</strong> ({uccs.map((u) => u.name).join(", ")}) for urgent but not life-threatening problems.
                </li>
              )}
              <li><strong>Walk-in clinic or pharmacist</strong> for minor illnesses and injuries.</li>
              <li><strong>Not sure?</strong> {healthLine}.</li>
            </ul>
            <Link href="/guides/er-or-walk-in-clinic" className="mt-3 inline-block font-medium text-[#12355B] hover:underline">
              ER, urgent care or walk-in clinic? &rarr;
            </Link>
          </section>

          <section className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Common questions about ERs in {city.name}</h2>
            <div className="space-y-4">
              {faqs.map((f, i) => (
                <div key={i} className="border-b border-gray-100 last:border-0 pb-4 last:pb-0">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1.5">{f.q}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-8">
          {nearbyCities.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">Nearby cities</h2>
              <ul className="flex flex-wrap gap-2">
                {nearbyCities.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/cities/${c.slug}`} className="inline-block rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-700 hover:border-[#12355B] hover:text-[#12355B]">
                      {c.name} <span className="text-gray-400">{Math.round(c.km)} km</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Wider area</h2>
            <ul className="space-y-2">
              {province && (
                <li><Link href={`/provinces/${province.slug}`} className="text-[#12355B] hover:underline">All ERs in {province.name} &rarr;</Link></li>
              )}
              <li><Link href="/cities" className="text-[#12355B] hover:underline">All cities &rarr;</Link></li>
              <li><Link href="/hospitals" className="text-[#12355B] hover:underline">All departments &rarr;</Link></li>
            </ul>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Colour guide</h2>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-green-500" /><span className="text-gray-600">Under 2 hours</span></div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-amber-500" /><span className="text-gray-600">2 to 4 hours</span></div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-500" /><span className="text-gray-600">4 hours or more</span></div>
            </div>
            <p className="text-xs text-gray-500 mt-3">Colours show the length of the published figure only, whatever it measures.</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Related guides</h2>
            <div className="space-y-2.5">
              {[
                { href: "/guides/understanding-er-wait-figures", t: "Understanding wait figures" },
                { href: "/guides/triage-ctas-explained", t: "How ER triage works" },
                { href: "/guides/health-lines-by-province", t: "Health lines by province" },
              ].map((g) => (
                <Link key={g.href} href={g.href} className="block p-3 rounded-lg border border-gray-100 hover:border-gray-200 hover:shadow-sm text-sm font-medium text-gray-900">
                  {g.t}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
                { "@type": "ListItem", position: 2, name: "Cities", item: `${SITE_URL}/cities/` },
                ...(province ? [{ "@type": "ListItem", position: 3, name: province.name, item: `${SITE_URL}/provinces/${province.slug}/` }] : []),
                { "@type": "ListItem", position: province ? 4 : 3, name: city.name, item: `${SITE_URL}/cities/${city.slug}/` },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "ItemList",
              name: `Emergency departments near ${city.name}`,
              itemListElement: units.map((u, i) => ({ "@type": "ListItem", position: i + 1, name: u.name, url: `${SITE_URL}/hospitals/${u.slug}/` })),
            },
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ]).replace(/</g, "\\u003c"),
        }}
      />

      <PageTrust />
    </div>
  );
}
