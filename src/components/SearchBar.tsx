"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

// Mirrors public/search-index.json (scripts/generate-search-index.ts).
interface SearchEntry {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  region: string | null;
  postcode: string | null;
  wait_minutes: number | null;
  wait_band?: string | null;
}

export function SearchBar() {
  // The hospital list is loaded on demand from a small static JSON rather than
  // embedded in every page's payload (see generate-search-index.ts).
  const [hospitals, setHospitals] = useState<SearchEntry[]>([]);
  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  // Active option for keyboard navigation (-1 = none highlighted).
  const [activeIndex, setActiveIndex] = useState(-1);
  const router = useRouter();
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load the search index once (cached by the browser thereafter).
  useEffect(() => {
    let active = true;
    fetch("/search-index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: SearchEntry[]) => {
        if (active) setHospitals(data);
      })
      .catch(() => {
        /* search simply has no suggestions if the index can't load */
      });
    return () => {
      active = false;
    };
  }, []);

  const normalize = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "");
  const filtered = query.length >= 2
    ? hospitals
        .filter(
          (h) =>
            normalize(h.name).includes(normalize(query)) ||
            (h.city ? normalize(h.city).includes(normalize(query)) : false) ||
            (h.region ? normalize(h.region).includes(normalize(query)) : false)
        )
        .slice(0, 8)
    : [];

  const listboxOpen = showResults && filtered.length > 0;

  function selectHospital(h: SearchEntry) {
    router.push(`/hospitals/${h.slug}`);
    setShowResults(false);
    setQuery("");
    setActiveIndex(-1);
  }

  function handleSubmit() {
    if (filtered.length === 1) {
      router.push(`/hospitals/${filtered[0].slug}`);
      setShowResults(false);
    } else if (query.trim()) {
      router.push(`/hospitals?q=${encodeURIComponent(query.trim())}`);
      setShowResults(false);
    } else {
      router.push("/hospitals");
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setShowResults(false);
      setActiveIndex(-1);
      return;
    }
    if (e.key === "Enter") {
      if (listboxOpen && activeIndex >= 0 && filtered[activeIndex]) {
        e.preventDefault();
        selectHospital(filtered[activeIndex]);
      } else {
        handleSubmit();
      }
      return;
    }
    if (!listboxOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
    }
  }

  function handleUseLocation() {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        router.push(
          `/near-me?lat=${position.coords.latitude}&lng=${position.coords.longitude}`
        );
        setLoading(false);
      },
      () => {
        alert("Location access denied. Please enable location services, or search by hospital or city name.");
        setLoading(false);
      }
    );
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Search by hospital, city or province"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowResults(true);
              setActiveIndex(-1);
            }}
            onFocus={() => setShowResults(true)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-label="Search by hospital, city or province"
            aria-expanded={listboxOpen}
            aria-controls="search-results-listbox"
            aria-autocomplete="list"
            aria-activedescendant={
              listboxOpen && activeIndex >= 0 ? `search-option-${activeIndex}` : undefined
            }
            className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-3 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#12355B] focus:border-transparent shadow-sm"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="rounded-xl bg-[#12355B] px-5 py-3 text-sm font-medium text-white hover:bg-[#0C2640] transition-colors shadow-sm disabled:opacity-50"
        >
          {loading ? "..." : "Search"}
        </button>
      </div>

      {/* Screen-reader announcement of result count */}
      <div aria-live="polite" role="status" className="sr-only">
        {showResults && query.length >= 2
          ? filtered.length > 0
            ? `${filtered.length} hospital${filtered.length === 1 ? "" : "s"} found. Use the up and down arrow keys to review, Enter to open.`
            : "No hospitals found."
          : ""}
      </div>

      <div className="mt-2 flex items-center gap-3">
        <button
          onClick={handleUseLocation}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-sm text-[#12355B] hover:underline font-medium disabled:opacity-50"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
            <circle cx="12" cy="9" r="2.5" />
          </svg>
          Use my location
        </button>
        <span className="text-xs text-gray-500">
          We use your location once. Nothing is stored.
        </span>
      </div>

      {/* Dropdown results */}
      {listboxOpen && (
        <ul
          id="search-results-listbox"
          role="listbox"
          aria-label="Hospital search results"
          className="absolute top-[52px] left-0 right-0 rounded-xl border border-gray-200 bg-white shadow-lg z-50 overflow-hidden max-h-[360px] overflow-y-auto"
        >
          {filtered.map((h, i) => (
            <li
              key={h.id}
              id={`search-option-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseEnter={() => setActiveIndex(i)}
              onClick={() => selectHospital(h)}
              className={`w-full px-4 py-3 text-left flex items-center justify-between border-b border-gray-50 last:border-0 transition-colors cursor-pointer ${
                i === activeIndex ? "bg-blue-50" : "hover:bg-blue-50"
              }`}
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{h.name}</p>
                <p className="text-xs text-gray-500">
                  {h.city}
                  {h.region ? `, ${h.region}` : ""}
                </p>
              </div>
              {h.wait_minutes !== null && (
                <div className="flex items-center gap-1.5 ml-4">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      h.wait_minutes < 120
                        ? "bg-green-500"
                        : h.wait_minutes < 240
                          ? "bg-amber-500"
                          : "bg-red-500"
                    }`}
                  />
                  <span className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                    {h.wait_band ?? `${Math.floor(h.wait_minutes / 60) > 0 ? `${Math.floor(h.wait_minutes / 60)} hr ` : ""}${h.wait_minutes % 60} min`}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {showResults && query.length >= 2 && filtered.length === 0 && (
        <div className="absolute top-[52px] left-0 right-0 rounded-xl border border-gray-200 bg-white shadow-lg z-50 p-4 text-sm text-gray-500">
          No hospitals found for &ldquo;{query}&rdquo;. Try a city name, or use your location.
        </div>
      )}
    </div>
  );
}
