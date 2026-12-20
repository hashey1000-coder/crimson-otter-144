"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export interface MapHospital {
  slug: string;
  name: string;
  city: string | null;
  type: string;
  lat: number;
  lng: number;
  wait_minutes: number | null;
  wait_band?: string | null;
  metric_label: string;
}

const LEAFLET_VERSION = "1.9.4";
const CSS_URL = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.css`;
const JS_URL = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.js`;

function band(mins: number | null): { color: string; label: string } {
  if (mins === null) return { color: "#9ca3af", label: "No data" };
  if (mins < 120) return { color: "#16a34a", label: "Under 2h" };
  if (mins <= 240) return { color: "#d97706", label: "2–4h" };
  return { color: "#dc2626", label: "Over 4h" };
}

function loadLeaflet(): Promise<void> {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).L) return resolve();
    if (!document.querySelector(`link[href="${CSS_URL}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = CSS_URL;
      document.head.appendChild(link);
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${JS_URL}"]`
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("leaflet")));
      return;
    }
    const script = document.createElement("script");
    script.src = JS_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("leaflet failed to load"));
    document.head.appendChild(script);
  });
}

export function HospitalsMap({ hospitals }: { hospitals: MapHospital[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let map: any = null;

    loadLeaflet()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const L = (window as any).L;

        map = L.map(containerRef.current, {
          center: [53.5, -105],
          zoom: 4,
          scrollWheelZoom: false,
        });

        // On touch devices a one-finger drag would pan the map and swallow the
        // page scroll, trapping the reader on a full-height map. Disable the
        // one-finger drag and let the browser scroll the page vertically
        // (touch-action: pan-y); pinch-to-zoom and the +/- buttons still work.
        const isTouch =
          typeof window !== "undefined" &&
          (window.matchMedia?.("(pointer: coarse)").matches ||
            "ontouchstart" in window ||
            navigator.maxTouchPoints > 0);
        if (isTouch) {
          map.dragging.disable();
          containerRef.current.style.touchAction = "pan-y";
        }

        L.tileLayer(
          "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 18,
          }
        ).addTo(map);

        for (const h of hospitals) {
          const mins = h.wait_minutes;
          const b = band(mins);
          const fmt = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`);
          const waitTxt =
            mins === null
              ? "No live figure"
              : `${h.wait_band ?? fmt(mins)}<br/><span style="color:#6b7280;font-weight:400;font-size:11px">${h.metric_label}</span>`;

          const marker = L.circleMarker([h.lat, h.lng], {
            radius: isTouch ? 9 : 7,
            color: "#ffffff",
            weight: 1.5,
            fillColor: b.color,
            fillOpacity: 0.9,
            // Keep a pin tap on the pin — don't let it bubble to the map and
            // immediately re-close the popup it just opened.
            bubblingMouseEvents: false,
          }).addTo(map);

          const esc = (s: string) =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          marker.bindPopup(
            `<div style="min-width:150px">
               <strong>${esc(h.name)}</strong><br/>
               <span style="color:#6b7280">${esc(h.city || "")}</span><br/>
               <span style="font-weight:600">${waitTxt}</span><br/>
               <a href="/hospitals/${h.slug}/" style="color:#12355B;font-weight:600">View details →</a>
             </div>`
          );
        }

        if (!cancelled) setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      if (map) map.remove();
    };
  }, [hospitals]);

  return (
    <div>
      <div className="relative rounded-2xl overflow-hidden border border-gray-200">
        <div
          ref={containerRef}
          className="h-[58vh] min-h-[360px] sm:h-[70vh] w-full bg-gray-100 z-0"
        />
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50/80 pointer-events-none">
            <span className="text-sm text-gray-500">Loading map…</span>
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50 p-6 text-center">
            <span className="text-sm text-gray-600">
              The map couldn&apos;t load. Try the{" "}
              <Link href="/hospitals" className="text-[#12355B] underline">
                hospitals list
              </Link>{" "}
              instead.
            </span>
          </div>
        )}
      </div>

      {/* Touch hint */}
      <p className="mt-3 text-xs text-gray-500 sm:hidden">
        Tap a pin for details. Pinch to zoom, or use the + / − buttons — a
        one-finger swipe scrolls the page.
      </p>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-600">
        {[
          { c: "#16a34a", l: "Under 2 hours" },
          { c: "#d97706", l: "2–4 hours" },
          { c: "#dc2626", l: "Over 4 hours" },
          { c: "#9ca3af", l: "No current data" },
        ].map((x) => (
          <span key={x.l} className="flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-full border border-white shadow-sm"
              style={{ backgroundColor: x.c }}
            />
            {x.l}
          </span>
        ))}
      </div>
    </div>
  );
}
