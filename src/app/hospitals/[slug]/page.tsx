import { alternatesFor, SITE_URL } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHospitalBySlug, getHospitalReadings, getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { formatWaitTime, waitSeverity, severityDotColor, haversineDistance, formatLocalTime, waitText } from "@/lib/utils";
import { metricFor, RANGE_METRICS } from "@/lib/metrics";
import { provinceByName } from "@/lib/provinces";
import { HospitalHistory } from "@/components/HospitalHistory";
import { WaitTrendChart } from "@/components/WaitTrendChart";
import { PageTrust } from "@/components/PageTrust";
import { HOSPITAL_DESCRIPTIONS } from "@/lib/hospital-descriptions";

export function generateStaticParams() {
  return getAllHospitalsWithWaits().map((h) => ({ slug: h.slug }));
}

function deptLabel(type: string): string {
  return type === "UCC" ? "Urgent care centre" : "Emergency department";
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const h = getHospitalBySlug(slug);
  if (!h) return { title: "Hospital not found" };
  const live = h.metric !== "none";
  return {
    title: live ? `${h.name} ER Wait Time${h.city ? ` (${h.city})` : ""}` : `${h.name} ER${h.city ? `, ${h.city}` : ""}: Wait Time Information`,
    description: live
      ? `Latest published ${h.type === "UCC" ? "urgent care" : "emergency department"} wait at ${h.name}${h.city ? ` in ${h.city}` : ""}, ${h.region}, from ${h.trust_name}, with what the figure measures and nearby options.`
      : `${h.name}${h.city ? ` in ${h.city}` : ""}, ${h.region}: its operator does not publish a live ER wait. What to do instead, and where to get advice.`,
    alternates: alternatesFor(`/hospitals/${slug}/`),
  };
}

export default async function HospitalDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hospital = getHospitalBySlug(slug);
  if (!hospital) notFound();

  const metric = metricFor(hospital.metric);
  const province = provinceByName(hospital.region);
  const readings = getHospitalReadings(hospital.id, 24);
  const trendReadings = getHospitalReadings(hospital.id, 168);
  const severity = waitSeverity(hospital.wait_minutes);
  const all = getAllHospitalsWithWaits();

  // Nearby: by distance when we have verified coordinates, otherwise same city.
  const nearby =
    hospital.lat !== null && hospital.lng !== null
      ? all
          .filter((h) => h.id !== hospital.id && h.lat !== null && h.lng !== null)
          .map((h) => ({ ...h, distance: haversineDistance(hospital.lat!, hospital.lng!, h.lat!, h.lng!) as number | null }))
          .filter((h) => (h.distance ?? 0) <= 75)
          .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
          .slice(0, 6)
      : all
          .filter((h) => h.id !== hospital.id && h.city && h.city === hospital.city && h.region === hospital.region)
          .map((h) => ({ ...h, distance: null as number | null }))
          .slice(0, 6);

  const description = hospital.about_text?.trim() || HOSPITAL_DESCRIPTIONS[hospital.slug] || null;
  const hasLive = hospital.wait_minutes !== null;
  const publishesLive = hospital.metric !== "none";

  const faqs: { q: string; a: string }[] = [
    {
      q: `What does the wait figure for ${hospital.name} mean?`,
      a: publishesLive
        ? `${metric.explain} Patients are triaged and the most urgent are seen first, so your own wait can be shorter or much longer.`
        : `${hospital.trust_name} does not publish a live wait for this department that we can read. We do not estimate one.`,
    },
    {
      q: `Should I go to ${hospital.name} or somewhere else?`,
      a: "For anything life-threatening (chest pain, signs of stroke, severe bleeding or difficulty breathing), call 911 or go to the nearest emergency department, whatever the posted wait. For less urgent problems, a walk-in clinic, urgent care centre or your province's health line may be quicker.",
    },
    {
      q: "How often is this page updated?",
      a: publishesLive
        ? "We read the source each time the site is rebuilt. The time shown next to the figure is when we last read it. Sources refresh at different rates, from every few minutes to hourly."
        : "This page is updated if the operator starts publishing a live wait we can read.",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo;{" "}
        <Link href="/hospitals" className="hover:text-gray-700">Hospitals</Link> &rsaquo;{" "}
        {province && (
          <>
            <Link href={`/provinces/${province.slug}`} className="hover:text-gray-700">{province.name}</Link> &rsaquo;{" "}
          </>
        )}
        {hospital.name}
      </nav>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 mb-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              {hospital.name}: {hospital.type === "UCC" ? "urgent care" : "ER"} wait time
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
              <span className="px-2.5 py-1 rounded-full font-medium bg-blue-50 text-blue-700">{deptLabel(hospital.type)}</span>
              {hospital.city && <span className="text-gray-600">{hospital.city}, {hospital.region}</span>}
              {hospital.opening_hours && (
                <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{hospital.opening_hours}</span>
              )}
            </div>
            <p className="text-sm text-gray-600 mt-4">
              Operated by <strong>{hospital.trust_name}</strong>.
              {hasLive && hospital.scraped_at && <> Figure read {formatLocalTime(hospital.scraped_at)}.</>}
            </p>
          </div>

          <div className="bg-gray-50 rounded-xl p-6 text-center md:min-w-[280px] md:max-w-[320px]">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-medium mb-2">{metric.label}</p>
            {hasLive ? (
              <>
                <div className="flex items-center justify-center gap-2">
                  <span className={`w-3 h-3 rounded-full ${severityDotColor(severity)}`} />
                  <span className="text-4xl font-bold text-gray-900">{waitText(hospital.wait_minutes!, hospital.wait_band)}</span>
                </div>
                {hospital.wait_band && (
                  <p className="text-xs text-gray-500 mt-1">
                    as published
                    {/^\d+(\.\d+)?\s*hrs?$/i.test(hospital.wait_band) ? ` (${formatWaitTime(hospital.wait_minutes!)})` : ""}
                  </p>
                )}
              </>
            ) : publishesLive ? (
              <p className="text-lg text-gray-500">No figure in the latest reading{hospital.opening_hours ? "" : " (it may be closed)"}.</p>
            ) : (
              <p className="text-lg font-semibold text-gray-600">No live data published</p>
            )}
            {(hospital.patients_waiting !== null || hospital.total_patients !== null || hospital.occupancy_pct !== null) && (
              <dl className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-2 gap-3 text-left">
                {hospital.patients_waiting !== null && (
                  <div>
                    <dt className="text-xs text-gray-500">Waiting to see a doctor</dt>
                    <dd className="text-xl font-bold text-gray-900">{hospital.patients_waiting}</dd>
                  </div>
                )}
                {hospital.total_patients !== null && (
                  <div>
                    <dt className="text-xs text-gray-500">People in the department</dt>
                    <dd className="text-xl font-bold text-gray-900">{hospital.total_patients}</dd>
                  </div>
                )}
                {hospital.occupancy_pct !== null && (
                  <div>
                    <dt className="text-xs text-gray-500">Stretcher occupancy</dt>
                    <dd className="text-xl font-bold text-gray-900">{hospital.occupancy_pct}%</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-100 text-sm text-gray-600 space-y-2">
          <p><strong>What this measures:</strong> {metric.explain}</p>
          {hospital.source_url && (
            <p>
              <strong>Source:</strong>{" "}
              <a href={hospital.source_url} target="_blank" rel="noopener noreferrer" className="text-[#12355B] hover:underline">
                {new URL(hospital.source_url).hostname.replace(/^www\./, "")}
              </a>
              {hospital.region === "Quebec" && (
                <>
                  {" "}and the MSSS hourly emergency data on{" "}
                  <a href="https://www.donneesquebec.ca/" target="_blank" rel="noopener noreferrer" className="text-[#12355B] hover:underline">Données Québec</a>{" "}
                  (CC-BY 4.0, Ministère de la Santé et des Services sociaux)
                </>
              )}
              .
            </p>
          )}
          <p className="text-xs text-gray-500">
            Life-threatening emergency? Call 911. Different sources measure different things, so do not compare this
            figure directly with a figure of a different type.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {description && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">About {hospital.name}</h2>
              <div className="space-y-3 text-sm text-gray-600 leading-relaxed">
                {description.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Department details</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {hospital.address && (
                <div><dt className="text-gray-500">Address</dt><dd className="text-gray-900 mt-0.5">{hospital.address}</dd></div>
              )}
              {hospital.city && (
                <div><dt className="text-gray-500">City</dt><dd className="text-gray-900 mt-0.5">{hospital.city}{hospital.postcode ? `, ${hospital.postcode}` : ""}</dd></div>
              )}
              {hospital.phone && (
                <div><dt className="text-gray-500">Phone</dt><dd className="mt-0.5"><a href={`tel:${hospital.phone}`} className="text-[#12355B] hover:underline">{hospital.phone}</a></dd></div>
              )}
              <div><dt className="text-gray-500">Operator</dt><dd className="text-gray-900 mt-0.5">{hospital.trust_name}</dd></div>
              <div><dt className="text-gray-500">Type</dt><dd className="text-gray-900 mt-0.5">{deptLabel(hospital.type)}</dd></div>
              {hospital.website && (
                <div><dt className="text-gray-500">Official page</dt><dd className="mt-0.5"><a href={hospital.website} target="_blank" rel="noopener noreferrer" className="text-[#12355B] hover:underline break-all">{hospital.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></dd></div>
              )}
            </dl>
          </div>

          {publishesLive && !RANGE_METRICS.has(hospital.metric) && <WaitTrendChart readings={trendReadings} hospitalName={hospital.name} />}
          {publishesLive && readings.length > 0 && <HospitalHistory readings={readings} hospitalName={hospital.name} />}

          {!publishesLive && (
            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 text-sm text-amber-900 leading-relaxed">
              <h2 className="text-lg font-semibold mb-2">No live wait is published for this department</h2>
              <p>
                {province?.publishes} If you are unsure whether you need an emergency department, call your
                province&apos;s health line (see our{" "}
                <Link href="/guides/health-lines-by-province" className="underline">health lines guide</Link>). In an
                emergency, call 911.
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Common questions about {hospital.name}</h2>
            <div className="space-y-4">
              {faqs.map((f, i) => (
                <div key={i} className="border-b border-gray-100 last:border-0 pb-4 last:pb-0">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1.5">{f.q}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-8">
          {nearby.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Other departments nearby</h2>
              <div className="space-y-3">
                {nearby.map((h) => (
                  <Link key={h.id} href={`/hospitals/${h.slug}`} className="block p-4 rounded-xl border border-gray-100 hover:shadow-sm hover:border-gray-200 transition-all">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {h.distance !== null && <p className="text-xs text-gray-500 mb-0.5">{h.distance.toFixed(1)} km</p>}
                        <p className="text-sm font-medium text-gray-900">{h.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{metricFor(h.metric).label}</p>
                      </div>
                      <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                        {h.wait_minutes !== null ? waitText(h.wait_minutes, h.wait_band) : "—"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-600 leading-relaxed">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Is it an emergency?</h2>
            <p>
              Call <strong>911</strong> for chest pain, signs of stroke, severe bleeding, difficulty breathing or a
              serious injury. For minor problems, see{" "}
              <Link href="/guides/er-or-walk-in-clinic" className="text-[#12355B] underline">ER, urgent care or walk-in clinic?</Link>
            </p>
          </div>
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": hospital.type === "UCC" ? "MedicalClinic" : "Hospital",
              name: hospital.name,
              url: `${SITE_URL}/hospitals/${hospital.slug}/`,
              ...(hospital.phone ? { telephone: hospital.phone } : {}),
              address: {
                "@type": "PostalAddress",
                ...(hospital.address ? { streetAddress: hospital.address } : {}),
                ...(hospital.city ? { addressLocality: hospital.city } : {}),
                addressRegion: province?.code ?? hospital.region,
                ...(hospital.postcode ? { postalCode: hospital.postcode } : {}),
                addressCountry: "CA",
              },
              ...(hospital.lat !== null && hospital.lng !== null
                ? { geo: { "@type": "GeoCoordinates", latitude: hospital.lat, longitude: hospital.lng } }
                : {}),
              ...(hospital.type === "ED" ? { availableService: { "@type": "MedicalProcedure", name: "Emergency department" } } : {}),
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
                { "@type": "ListItem", position: 2, name: "Hospitals", item: `${SITE_URL}/hospitals/` },
                ...(province
                  ? [{ "@type": "ListItem", position: 3, name: province.name, item: `${SITE_URL}/provinces/${province.slug}/` }]
                  : []),
                { "@type": "ListItem", position: province ? 4 : 3, name: hospital.name, item: `${SITE_URL}/hospitals/${hospital.slug}/` },
              ],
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
