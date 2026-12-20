export function generateId(): string {
  return crypto.randomUUID();
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Absolute clock time for a reading, shown in Eastern Time with an "ET"
 * suffix, e.g. "8:37 p.m. ET, Dec 11". Pages are statically exported, so
 * relative phrases ("5 min ago") would be frozen at build time. SQLite
 * timestamps are UTC without a zone marker, so treat them as UTC explicitly.
 */
export function formatLocalTime(dateStr: string, tz?: string): string {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(dateStr) ? dateStr : dateStr.replace(" ", "T") + "Z";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const zone = tz ?? "America/Toronto";
  const time = d
    .toLocaleTimeString("en-CA", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true })
    .replace(/\s+/g, " ");
  const day = d.toLocaleDateString("en-CA", { timeZone: zone, month: "short", day: "numeric" });
  if (!tz) return `${time} ET, ${day}`;
  const abbr =
    new Intl.DateTimeFormat("en-CA", { timeZone: zone, timeZoneName: "shortGeneric" })
      .formatToParts(d)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  return `${time} ${abbr}, ${day}`.replace(/\s+,/, ",");
}

/** Local date (YYYY-MM-DD), hour (0-23) and weekday (0 = Monday) in a zone. */
export function localParts(dateStr: string, tz: string): { date: string; hour: number; dow: number } {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(dateStr) ? dateStr : dateStr.replace(" ", "T") + "Z";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dows = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: parseInt(get("hour"), 10) % 24, dow: Math.max(0, dows.indexOf(get("weekday").slice(0, 3))) };
}

/** "6am", "midday", "11pm". */
export function hourLabel(h: number): string {
  if (h === 0) return "midnight";
  if (h === 12) return "midday";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

/** Operator name for display (kept as a function so call sites stay simple). */
export function operatorName(name: string | null | undefined): string | null {
  return name ?? null;
}

/**
 * A live wait as people should read it: the source's own band wording when
 * it publishes one ("Over 5 hours"), otherwise the formatted exact figure.
 */
export function waitText(minutes: number, band?: string | null): string {
  return band ? band : formatWaitTime(minutes);
}

export function formatWaitTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs} hr ${mins} min`;
}

export function waitSeverity(
  minutes: number | null
): "short" | "moderate" | "long" | "unknown" {
  if (minutes === null) return "unknown";
  if (minutes < 120) return "short";
  if (minutes < 240) return "moderate";
  return "long";
}

export function severityColor(severity: string): string {
  switch (severity) {
    case "short":
      return "text-green-600 bg-green-50 border-green-200";
    case "moderate":
      return "text-amber-600 bg-amber-50 border-amber-200";
    case "long":
      return "text-red-600 bg-red-50 border-red-200";
    default:
      return "text-gray-500 bg-gray-50 border-gray-200";
  }
}

export function severityDotColor(severity: string): string {
  switch (severity) {
    case "short":
      return "bg-green-500";
    case "moderate":
      return "bg-amber-500";
    case "long":
      return "bg-red-500";
    default:
      return "bg-gray-400";
  }
}
