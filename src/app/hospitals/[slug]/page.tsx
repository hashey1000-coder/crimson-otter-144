import { alternatesFor, SITE_URL } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getHospitalBySlug,
  getHospitalReadings,
  getAllHospitalsWithWaits,
  getHospitalWaitPatterns,
  type HospitalWithWait,
} from "@/lib/data/hospitals";
import {
  formatWaitTime,
  waitSeverity,
  severityDotColor,
  haversineDistance,
  formatLocalTime,
  waitText,
  hourLabel,
} from "@/lib/utils";
import { metricFor, RANGE_METRICS } from "@/lib/metrics";
import { provinceByName, tzForRegion } from "@/lib/provinces";
import { HospitalHistory } from "@/components/HospitalHistory";
import { WaitTrendChart } from "@/components/WaitTrendChart";
import { WaitPatterns } from "@/components/WaitPatterns";
import { PageTrust } from "@/components/PageTrust";
import { HOSPITAL_DESCRIPTIONS } from "@/lib/hospital-descriptions";
import { cityForHospital } from "@/lib/data/cities";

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
      ? `Latest published ${h.type === "UCC" ? "urgent care" : "emergency department"} wait at ${h.name}${h.city ? ` in ${h.city}` : ""}, ${h.region}, from ${h.trust_name}: what the figure measures, recent readings, busiest times and nearby options.`
      : `${h.name}${h.city ? ` in ${h.city}` : ""}, ${h.region}: its operator does not publish a live ER wait. Address, nearby departments with live waits, and where to get advice.`,
    alternates: alternatesFor(`/hospitals/${slug}/`),
  };
}

/** Deterministic per-hospital wording, so 750 pages don't ask identical questions. */
function variantPicker(key: string) {
  let seed = 2166136261;
  for (let i = 0; i < key.length; i++) {
    seed ^= key.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return (options: string[], slot: number) => options[((seed ^ Math.imul(slot, 2654435761)) >>> 0) % options.length];
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default async function HospitalDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hospital = getHospitalBySlug(slug);
  if (!hospital) notFound();

  const metric = metricFor(hospital.metric);
  const province = provinceByName(hospital.region);
  const tz = tzForRegion(hospital.region);
  const isRange = RANGE_METRICS.has(hospital.metric);
  const readings = getHospitalReadings(hospital.id, 24);
  const trendReadings = getHospitalReadings(hospital.id, 168);
  const patterns = isRange ? null : getHospitalWaitPatterns(hospital.id, tz);
  const severity = waitSeverity(hospital.wait_minutes);
  const all = getAllHospitalsWithWaits();
  const hasLive = hospital.wait_minutes !== null;
  const publishesLive = hospital.metric !== "none";
  const zoneLabel =
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? "local time";

  // Nearby: by distance when we have verified coordinates, otherwise same city.
  const nearby: (HospitalWithWait & { distance: number | null })[] =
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
  const nearbyLive = nearby.filter((h) => h.wait_minutes !== null);

  // Change since the previous stored reading (same source, within 90 minutes).
  const prev = readings[1];
  const change =
    !isRange &&
    hasLive &&
    readings[0]?.wait_minutes === hospital.wait_minutes &&
    prev?.wait_minutes !== null &&
    prev?.wait_minutes !== undefined &&
    new Date(readings[0].scraped_at.replace(" ", "T") + "Z").getTime() -
      new Date(prev.scraped_at.replace(" ", "T") + "Z").getTime() <=
      90 * 60 * 1000
      ? hospital.wait_minutes! - prev.wait_minutes
      : null;

  // 24-hour and 7-day summaries from stored readings.
  const day = readings.map((r) => r.wait_minutes).filter((v): v is number => v !== null);
  const week = trendReadings.map((r) => r.wait_minutes).filter((v): v is number => v !== null);
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  const showStats = publishesLive && !isRange && day.length >= 3;

  // Same measure, same province: the only fair comparison.
  const peers = all.filter((h) => h.metric === hospital.metric && h.region === hospital.region && h.wait_minutes !== null);
  const peerAvg = peers.length >= 3 ? avg(peers.map((h) => h.wait_minutes!)) : null;
  const rank =
    hasLive && peers.length >= 3
      ? [...peers].sort((a, b) => a.wait_minutes! - b.wait_minutes!).findIndex((h) => h.id === hospital.id) + 1
      : 0;

  const description = hospital.about_text?.trim() || HOSPITAL_DESCRIPTIONS[hospital.slug] || null;
  const directions =
    hospital.lat !== null && hospital.lng !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${hospital.lat},${hospital.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [hospital.name, hospital.address, hospital.city, province?.code].filter(Boolean).join(", ")
        )}`;
  const where = hospital.city ? `${hospital.city}, ${hospital.region}` : hospital.region;
  const cityPage = cityForHospital(hospital);
  const readAt = hospital.scraped_at ? formatLocalTime(hospital.scraped_at, tz) : null;

  let lowHour = -1, highHour = -1;
  patterns?.byHour.forEach((v, i) => {
    if (v === null) return;
    if (lowHour < 0 || v < (patterns.byHour[lowHour] as number)) lowHour = i;
    if (highHour < 0 || v > (patterns.byHour[highHour] as number)) highHour = i;
  });

  const pick = variantPicker(hospital.slug);
  const dept = hospital.type === "UCC" ? "urgent care centre" : "emergency department";
  const faqs: { q: string; a: string }[] = [
    {
      q: pick(
        [
          `What is the wait at ${hospital.name} right now?`,
          `How long is the ER wait at ${hospital.name}?`,
          `How busy is ${hospital.name}'s ${dept} at the moment?`,
        ],
        1
      ),
      a: hasLive
        ? `The latest figure we read${readAt ? ` (${readAt})` : ""} is ${waitText(hospital.wait_minutes!, hospital.wait_band)}, published by ${hospital.trust_name} as "${metric.label.toLowerCase()}". Patients are triaged and the most urgent are seen first, so your own wait may be shorter or much longer.`
        : publishesLive
          ? `${hospital.trust_name} publishes a figure for this department, but there was none in the latest reading. It may be closed or between updates. Check the official page, or call your health line for advice.`
          : `${hospital.trust_name} does not publish a live wait for this department that we can read, and we do not estimate one.`,
    },
    {
      q: `What does the wait figure for ${hospital.name} mean?`,
      a: publishesLive
        ? metric.explain
        : `There is no published figure for ${hospital.name}. ${province?.publishes ?? ""}`.trim(),
    },
    {
      q: pick(
        [
          `When is ${hospital.name} usually least busy?`,
          `What is the best time to go to ${hospital.name}?`,
          `When is the wait at ${hospital.name} usually shortest?`,
        ],
        2
      ),
      a:
        patterns && lowHour >= 0
          ? `In the readings we have stored over ${patterns.daysCovered} days, the published figure at ${hospital.name} has usually been lowest around ${hourLabel(lowHour)} and highest around ${hourLabel(highHour)} (${zoneLabel}). This is only a pattern: never delay emergency care to wait for a quieter time.`
          : `Emergency departments are generally quietest overnight and in the early morning, and busiest from late morning into the evening. We will show the pattern for ${hospital.name} once we have stored enough readings. Never delay emergency care to wait for a quieter time.`,
    },
    {
      q: pick(
        [`Where is ${hospital.name}?`, `What is the address of ${hospital.name}?`, `How do I get to ${hospital.name}?`],
        3
      ),
      a: `${hospital.name} is in ${where}${hospital.address ? ` at ${hospital.address}` : ""}${hospital.postcode && !hospital.address?.includes(hospital.postcode) ? `, ${hospital.postcode}` : ""}.${hospital.phone ? ` The phone number is ${hospital.phone}.` : ""} Use the directions link on this page, or check the operator's website for parking and entrances.`,
    },
    {
      q: pick(
        [
          `Should I go to ${hospital.name} or somewhere else?`,
          `Is there a shorter wait near ${hospital.name}?`,
          `Do I need the ER at ${hospital.name}, or a walk-in clinic?`,
        ],
        4
      ),
      a: `For anything life-threatening (chest pain, signs of stroke, severe bleeding or difficulty breathing), call 911 or go to the nearest emergency department, whatever the posted wait. For less urgent problems, a walk-in clinic, urgent care centre or your health line may be quicker${province ? ` (${province.healthLine.replace(/^Call/, "call")})` : ""}.${nearbyLive.length > 0 ? ` ${nearbyLive.length} nearby ${nearbyLive.length === 1 ? "department publishes" : "departments publish"} a live figure: see the list on this page, and check what each one measures before comparing.` : ""}`,
    },
    {
      q: `How often is the ${hospital.name} figure updated?`,
      a: publishesLive
        ? `We read the source about every 30 minutes and show the time of the latest reading next to the figure. Sources refresh at different rates, from every few minutes to hourly. If a source stops updating, the figure disappears after two hours rather than showing an old number.`
        : `This page is checked for a published figure every time the site updates. If ${hospital.trust_name} starts publishing a live wait we can read, it will appear here.`,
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

      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-8">
        <div className="relative h-28 md:h-36 w-full bg-gradient-to-br from-[#12355B]/15 via-[#12355B]/5 to-gray-50 flex items-center justify-center" aria-hidden="true">
          <svg viewBox="0 0 120 80" fill="none" className="w-28 h-20 opacity-40">
            <rect x="30" y="20" width="60" height="50" rx="4" stroke="#12355B" strokeWidth="2" />
            <rect x="45" y="5" width="30" height="55" rx="2" stroke="#12355B" strokeWidth="2" />
            <rect x="54" y="12" width="12" height="4" rx="1" fill="#C8102E" />
            <rect x="58" y="8" width="4" height="12" rx="1" fill="#C8102E" />
            <rect x="38" y="30" width="10" height="10" rx="1.5" fill="#12355B" opacity="0.3" />
            <rect x="72" y="30" width="10" height="10" rx="1.5" fill="#12355B" opacity="0.3" />
            <rect x="38" y="46" width="10" height="10" rx="1.5" fill="#12355B" opacity="0.3" />
            <rect x="72" y="46" width="10" height="10" rx="1.5" fill="#12355B" opacity="0.3" />
            <rect x="55" y="50" width="10" height="20" rx="2" fill="#12355B" opacity="0.5" />
          </svg>
          {province && (
            <span className="absolute top-3 left-3 rounded-md bg-white/90 border border-gray-200 px-2 py-0.5 text-xs font-bold text-[#12355B]">
              {province.code}
            </span>
          )}
        </div>

        <div className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                {hospital.name}: {hospital.type === "UCC" ? "urgent care" : "ER"} wait time
              </h1>
              {hospital.aliases && <p className="text-sm text-gray-500 mt-1">Also known as: {hospital.aliases}</p>}
              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
                <span className={`px-2.5 py-1 rounded-full font-medium ${hospital.type === "UCC" ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700"}`}>
                  {deptLabel(hospital.type)}
                </span>
                {hasLive && <span className="px-2.5 py-1 rounded-full font-medium bg-green-50 text-green-700">Live figure</span>}
                {!publishesLive && <span className="px-2.5 py-1 rounded-full font-medium bg-gray-100 text-gray-600">No live data published</span>}
                {where && <span className="text-gray-600">{where}</span>}
                {hospital.opening_hours && (
                  <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{hospital.opening_hours}</span>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-4">
                Operated by <strong>{hospital.trust_name}</strong>.
                {hasLive && readAt && <> Figure read {readAt}.</>}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#12355B] px-4 py-2 text-sm font-medium text-white hover:bg-[#0C2640]"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                    <circle cx="12" cy="9" r="2.5" />
                  </svg>
                  Directions
                </a>
                {hospital.phone && (
                  <a href={`tel:${hospital.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-[#12355B]">
                    Call {hospital.phone}
                  </a>
                )}
                {hospital.website && (
                  <a href={hospital.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-[#12355B]">
                    Official page
                  </a>
                )}
                {nearby.length > 0 && (
                  <Link
                    href={`/compare/?h=${[hospital.slug, ...nearby.slice(0, 3).map((h) => h.slug)].join(",")}`}
                    className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-[#12355B]"
                  >
                    Compare with nearby
                  </Link>
                )}
              </div>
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
                  {change !== null && (
                    <p className={`text-sm mt-2 font-medium ${change < 0 ? "text-green-600" : change > 0 ? "text-red-600" : "text-gray-500"}`}>
                      {change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} ${formatWaitTime(Math.abs(change))}`} since the previous reading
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8 min-w-0">
          {showStats && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">{hospital.name} at a glance</h2>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { k: "Lowest, last 24 hours", v: formatWaitTime(Math.min(...day)) },
                  { k: "Highest, last 24 hours", v: formatWaitTime(Math.max(...day)) },
                  { k: "Average, last 24 hours", v: formatWaitTime(avg(day)) },
                  { k: week.length > day.length ? "Average, last 7 days" : "Readings, last 24 hours", v: week.length > day.length ? formatWaitTime(avg(week)) : String(day.length) },
                ].map((s) => (
                  <div key={s.k} className="rounded-xl bg-gray-50 p-3">
                    <dt className="text-xs text-gray-500">{s.k}</dt>
                    <dd className="text-lg font-bold text-gray-900 mt-0.5">{s.v}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-gray-500 mt-3">From the figures we stored, all of the same measure ({metric.label.toLowerCase()}).</p>
            </div>
          )}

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
                <div><dt className="text-gray-500">City</dt><dd className="text-gray-900 mt-0.5">{cityPage ? <Link href={`/cities/${cityPage.slug}`} className="text-[#12355B] hover:underline">{hospital.city}</Link> : hospital.city}{hospital.postcode && !hospital.address?.includes(hospital.postcode) ? `, ${hospital.postcode}` : ""}</dd></div>
              )}
              {province && (
                <div>
                  <dt className="text-gray-500">Province</dt>
                  <dd className="mt-0.5"><Link href={`/provinces/${province.slug}`} className="text-[#12355B] hover:underline">{province.name}</Link></dd>
                </div>
              )}
              {hospital.phone && (
                <div><dt className="text-gray-500">Phone</dt><dd className="mt-0.5"><a href={`tel:${hospital.phone}`} className="text-[#12355B] hover:underline">{hospital.phone}</a></dd></div>
              )}
              {hospital.opening_hours && (
                <div><dt className="text-gray-500">Hours</dt><dd className="text-gray-900 mt-0.5">{hospital.opening_hours}</dd></div>
              )}
              <div><dt className="text-gray-500">Operator</dt><dd className="text-gray-900 mt-0.5">{hospital.trust_name}</dd></div>
              <div><dt className="text-gray-500">Type</dt><dd className="text-gray-900 mt-0.5">{deptLabel(hospital.type)}</dd></div>
              <div><dt className="text-gray-500">Published measure</dt><dd className="text-gray-900 mt-0.5">{publishesLive ? metric.label : "None"}</dd></div>
              {province && (
                <div><dt className="text-gray-500">Nurse advice line</dt><dd className="text-gray-900 mt-0.5">{province.healthLine}</dd></div>
              )}
              {hospital.website && (
                <div><dt className="text-gray-500">Official page</dt><dd className="mt-0.5"><a href={hospital.website} target="_blank" rel="noopener noreferrer" className="text-[#12355B] hover:underline break-all">{hospital.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></dd></div>
              )}
              <div>
                <dt className="text-gray-500">Directions</dt>
                <dd className="mt-0.5"><a href={directions} target="_blank" rel="noopener noreferrer" className="text-[#12355B] hover:underline">Open in Google Maps</a></dd>
              </div>
            </dl>
          </div>

          {publishesLive && !isRange && <WaitTrendChart readings={trendReadings} hospitalName={hospital.name} tz={tz} />}
          {patterns && <WaitPatterns patterns={patterns} hospitalName={hospital.name} metricLabel={metric.label} zoneLabel={zoneLabel} />}
          {publishesLive && readings.length > 0 && <HospitalHistory readings={readings} hospitalName={hospital.name} tz={tz} />}

          {publishesLive && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">{hospital.name} in context</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                {hasLive ? (
                  <>
                    The latest figure is <strong>{waitText(hospital.wait_minutes!, hospital.wait_band)}</strong>.{" "}
                    {peerAvg !== null ? (
                      <>
                        Of the {peers.length} departments in {hospital.region} that publish the same measure, it is{" "}
                        <strong>{rank === 1 ? "the lowest" : rank === peers.length ? "the highest" : rank <= peers.length / 2 ? `the ${ordinal(rank)} lowest` : `the ${ordinal(peers.length - rank + 1)} highest`}</strong>{" "}
                        right now, against an average of <strong>{formatWaitTime(peerAvg)}</strong>
                        {isRange ? " (comparing the top of each range)" : ""}.{" "}
                        {hospital.wait_minutes! > peerAvg * 1.25
                          ? "That is well above the provincial figure, so check the nearby departments listed on this page if your problem is not urgent."
                          : hospital.wait_minutes! < peerAvg * 0.75
                            ? "That is well below the provincial figure right now."
                            : "That is close to the provincial figure."}
                      </>
                    ) : (
                      <>Too few departments in {hospital.region} publish the same measure for a fair comparison, so we don&apos;t rank it.</>
                    )}
                  </>
                ) : (
                  <>There was no figure in the latest reading. It may be closed or between updates; check the official page before you go.</>
                )}
              </p>
              <Link href="/guides/understanding-er-wait-figures" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#12355B] hover:underline">
                Why figures from different sources can&apos;t be compared
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path d="M5 12h14m-7-7 7 7-7 7" />
                </svg>
              </Link>
            </div>
          )}

          {!publishesLive && (
            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 text-sm text-amber-900 leading-relaxed">
              <h2 className="text-lg font-semibold mb-2">No live wait is published for this department</h2>
              <p>
                {province?.publishes} If you are unsure whether you need an emergency department, call your
                province&apos;s health line{province ? ` (${province.healthLine.replace(/^Call/, "call")})` : ""}. In an emergency, call 911.
              </p>
              {nearbyLive.length > 0 && (
                <p className="mt-2">
                  {nearbyLive.length} nearby {nearbyLive.length === 1 ? "department publishes" : "departments publish"} a live figure; see the list on this page.
                </p>
              )}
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
                      <div className="min-w-0">
                        {h.distance !== null && <p className="text-xs text-gray-500 mb-0.5">{h.distance.toFixed(1)} km</p>}
                        <p className="text-sm font-medium text-gray-900">{h.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {h.metric === "none" ? "No live data published" : metricFor(h.metric).label}
                          {h.metric === hospital.metric && h.metric !== "none" ? " · same measure" : ""}
                        </p>
                        {h.type === "UCC" && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-50 text-purple-700">Urgent care</span>
                        )}
                      </div>
                      {h.wait_minutes !== null ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900 whitespace-nowrap">
                          <span className={`w-2 h-2 rounded-full ${severityDotColor(waitSeverity(h.wait_minutes))}`} />
                          {waitText(h.wait_minutes, h.wait_band)}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
              <Link
                href={`/compare/?h=${[hospital.slug, ...nearby.slice(0, 3).map((h) => h.slug)].join(",")}`}
                className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#12355B] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#0C2640] transition-colors"
              >
                Compare these side by side
              </Link>
              <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                <Link href="/near-me" className="font-medium text-[#12355B] hover:underline">Find by my location</Link>
                {cityPage && (
                  <Link href={`/cities/${cityPage.slug}`} className="font-medium text-[#12355B] hover:underline">All ERs near {cityPage.name} &rarr;</Link>
                )}
                {province && (
                  <Link href={`/provinces/${province.slug}`} className="font-medium text-[#12355B] hover:underline">All of {province.name} &rarr;</Link>
                )}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-600 leading-relaxed">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Is it an emergency?</h2>
            <p>
              Call <strong>911</strong> for chest pain, signs of stroke, severe bleeding, difficulty breathing or a
              serious injury.
            </p>
            {province && (
              <p className="mt-2">
                Not sure? Nurse advice in {province.name}: <strong>{province.healthLine}</strong>.
              </p>
            )}
            <p className="mt-2">
              For minor problems, see{" "}
              <Link href="/guides/er-or-walk-in-clinic" className="text-[#12355B] underline">ER, urgent care or walk-in clinic?</Link>
            </p>
          </div>

          {publishesLive && (
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">Colour guide</h2>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-green-500" /><span className="text-gray-600">Under 2 hours</span></div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-amber-500" /><span className="text-gray-600">2 to 4 hours</span></div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-500" /><span className="text-gray-600">4 hours or more</span></div>
              </div>
              <p className="text-xs text-gray-500 mt-3">Colours show the length of the published figure only, whatever it measures.</p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Related guides</h2>
            <div className="space-y-2.5">
              {[
                { href: "/guides/er-or-walk-in-clinic", t: "ER, urgent care or walk-in clinic?" },
                { href: "/guides/triage-ctas-explained", t: "How ER triage works" },
                { href: "/guides/health-lines-by-province", t: "Health lines by province" },
                { href: "/guides/understanding-er-wait-figures", t: "Understanding wait figures" },
              ].map((g) => (
                <Link key={g.href} href={g.href} className="block p-3 rounded-lg border border-gray-100 hover:border-gray-200 hover:shadow-sm text-sm font-medium text-gray-900 transition-all">
                  {g.t}
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-green-50 rounded-2xl border border-green-200 p-5">
            <p className="text-sm font-semibold text-green-800 mb-1">Source-linked</p>
            <p className="text-xs text-green-700 leading-relaxed">
              {publishesLive
                ? `This figure comes from ${hospital.trust_name}'s own public page, read about every 30 minutes. Follow the source link above to check it.`
                : `We check ${hospital.trust_name}'s public pages for a live figure every time the site updates.`}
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
