import type { WaitPatterns as Patterns } from "@/lib/data/hospitals";
import { formatWaitTime, hourLabel } from "@/lib/utils";

// Server-rendered "when is it usually busiest?" view, built from this
// department's own stored readings, in its local time. Static SVG.

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function barColor(v: number): string {
  return v < 120 ? "#16a34a" : v < 240 ? "#d97706" : "#dc2626";
}

function extremes(values: (number | null)[]) {
  let hi = -1, lo = -1;
  values.forEach((v, i) => {
    if (v === null) return;
    if (hi < 0 || v > (values[hi] as number)) hi = i;
    if (lo < 0 || v < (values[lo] as number)) lo = i;
  });
  return { hi, lo };
}

export function Bars({
  values,
  labels,
  showLabel,
  ariaLabel,
  color = barColor,
  title = (l, v) => `${l}: ${formatWaitTime(v)}`,
  minMax = 60,
  baseline,
}: {
  values: (number | null)[];
  labels: string[];
  showLabel: (i: number) => boolean;
  ariaLabel: string;
  color?: (v: number) => string;
  title?: (label: string, v: number) => string;
  minMax?: number;
  baseline?: number;
}) {
  const W = 800, H = 200, padL = 40, padR = 8, padT = 12, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = Math.max(minMax, ...values.filter((v): v is number => v !== null));
  const step = max > 150 ? 30 : 10;
  const yMax = Math.ceil((max * 1.1) / step) * step;
  const slot = plotW / values.length;
  const bw = Math.max(4, slot * 0.7);
  const y = (v: number) => padT + (1 - v / yMax) * plotH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
      {[0, Math.round(yMax / 2), yMax].map((val) => (
        <g key={val}>
          <line x1={padL} y1={y(val)} x2={W - padR} y2={y(val)} stroke="#f1f5f9" strokeWidth="1" />
          <text x={padL - 6} y={y(val) + 4} textAnchor="end" className="fill-gray-400" style={{ fontSize: "12px" }}>
            {val}
          </text>
        </g>
      ))}
      {baseline !== undefined && (
        <line x1={padL} y1={y(baseline)} x2={W - padR} y2={y(baseline)} stroke="#12355B" strokeDasharray="4 4" strokeWidth="1" opacity="0.5" />
      )}
      {values.map((v, i) => {
        const x = padL + i * slot + (slot - bw) / 2;
        return (
          <g key={i}>
            {v !== null ? (
              <rect x={x} y={y(v)} width={bw} height={padT + plotH - y(v)} rx="2" fill={color(v)} opacity="0.85">
                <title>{title(labels[i], v)}</title>
              </rect>
            ) : (
              <rect x={x} y={padT + plotH - 2} width={bw} height="2" fill="#e5e7eb" />
            )}
            {showLabel(i) && (
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" className="fill-gray-400" style={{ fontSize: "12px" }}>
                {labels[i]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function WaitPatterns({
  patterns,
  hospitalName,
  metricLabel,
  zoneLabel,
}: {
  patterns: Patterns;
  hospitalName: string;
  metricLabel: string;
  zoneLabel: string;
}) {
  const { byHour, byDay, readingCount, daysCovered, todayMax, todayMin } = patterns;
  const h = extremes(byHour);
  const d = extremes(byDay);
  const dayValues = byDay.filter((v) => v !== null).length;
  const hourLabels = Array.from({ length: 24 }, (_, i) => hourLabel(i));

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-1">When is {hospitalName} usually busiest?</h2>
      <p className="text-sm text-gray-600 mb-4">
        Average of the published figure ({metricLabel.toLowerCase()}) by time of day, from{" "}
        {readingCount.toLocaleString("en-CA")} readings we stored over {daysCovered} {daysCovered === 1 ? "day" : "days"}.
        Patterns are only a guide. If you need emergency care, go now.
      </p>

      <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 text-sm">
        <li className="rounded-xl bg-gray-50 p-3">
          <span className="block text-xs text-gray-500">Usually lowest</span>
          <strong className="text-gray-900">around {hourLabels[h.lo]}</strong>{" "}
          <span className="text-gray-600">({formatWaitTime(byHour[h.lo] as number)})</span>
        </li>
        <li className="rounded-xl bg-gray-50 p-3">
          <span className="block text-xs text-gray-500">Usually highest</span>
          <strong className="text-gray-900">around {hourLabels[h.hi]}</strong>{" "}
          <span className="text-gray-600">({formatWaitTime(byHour[h.hi] as number)})</span>
        </li>
        <li className="rounded-xl bg-gray-50 p-3">
          <span className="block text-xs text-gray-500">Today so far</span>
          {todayMax !== null && todayMin !== null ? (
            <strong className="text-gray-900">
              {todayMin === todayMax ? formatWaitTime(todayMin) : `${formatWaitTime(todayMin)} – ${formatWaitTime(todayMax)}`}
            </strong>
          ) : (
            <span className="text-gray-600">No readings yet today</span>
          )}
        </li>
      </ul>

      <h3 className="text-sm font-semibold text-gray-700 mb-2">By hour of day ({zoneLabel}), minutes</h3>
      <Bars
        values={byHour}
        labels={hourLabels}
        showLabel={(i) => i % 3 === 0}
        ariaLabel={`Bar chart of the average figure at ${hospitalName} by hour of day. Lowest around ${hourLabels[h.lo]}, highest around ${hourLabels[h.hi]}.`}
      />

      {dayValues >= 5 && (
        <>
          <h3 className="text-sm font-semibold text-gray-700 mt-5 mb-2">By day of week, minutes</h3>
          <Bars
            values={byDay}
            labels={DAY_SHORT}
            showLabel={() => true}
            ariaLabel={`Bar chart of the average figure at ${hospitalName} by day of week. Highest on ${DAY_NAMES[d.hi]}, lowest on ${DAY_NAMES[d.lo]}.`}
          />
          <p className="text-sm text-gray-600 mt-2">
            Highest day: <strong>{DAY_NAMES[d.hi]}</strong> ({formatWaitTime(byDay[d.hi] as number)}). Lowest:{" "}
            <strong>{DAY_NAMES[d.lo]}</strong> ({formatWaitTime(byDay[d.lo] as number)}).
          </p>
        </>
      )}
    </div>
  );
}
