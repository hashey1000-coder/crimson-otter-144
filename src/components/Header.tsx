"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const NAV_ITEMS = [
  { label: "Hospitals", href: "/hospitals" },
  { label: "Compare", href: "/compare" },
  { label: "Map", href: "/map" },
  { label: "Provinces", href: "/provinces" },
  { label: "Cities", href: "/cities" },
  { label: "Guides", href: "/guides" },
  { label: "FAQ", href: "/faq" },
  { label: "Near Me", href: "/near-me" },
];

const PROVINCE_LINKS = [
  { label: "AB", href: "/provinces/alberta" },
  { label: "BC", href: "/provinces/british-columbia" },
  { label: "MB", href: "/provinces/manitoba" },
  { label: "NB", href: "/provinces/new-brunswick" },
  { label: "NS", href: "/provinces/nova-scotia" },
  { label: "ON", href: "/provinces/ontario" },
  { label: "QC", href: "/provinces/quebec" },
  { label: "All provinces", href: "/provinces" },
];

export function Header({ builtAt }: { builtAt?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);

  // The page is rebuilt regularly; if this copy is much older than that,
  // the feeds indicator must not claim to be live. Ticks once a minute.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // Intentional one-shot sync after mount: the clock must only start on the
    // client, otherwise the SSR HTML and first client render disagree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const dataFresh =
    !builtAt || now === null
      ? true
      : now - new Date(builtAt).getTime() < 90 * 60_000;

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
      {/* Province bar */}
      <div className="hidden lg:block border-b border-gray-100 bg-gray-50">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-8">
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <span className="font-medium">Province:</span>
              {PROVINCE_LINKS.map((c) => (
                <Link
                  key={c.label}
                  href={c.href}
                  className="px-2 py-0.5 rounded hover:bg-gray-200 text-gray-600 hover:text-gray-900 transition-colors"
                >
                  {c.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-1.5" suppressHydrationWarning>
              {dataFresh ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                  </span>
                  <span className="text-xs text-green-700 font-medium">
                    data feeds active
                  </span>
                </>
              ) : (
                <>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                  <span className="text-xs text-amber-700 font-medium">
                    data update delayed
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main nav */}
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between">
          <Link href="/" className="flex items-baseline gap-0.5 whitespace-nowrap shrink-0">
            <span className="text-xl font-extrabold text-[#12355B]">ER</span>
            <span className="text-xl font-bold text-gray-700">Wait Times</span>
            <span className="text-lg font-medium text-[#B91C1C]">Canada</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="tel:911"
              className="hidden lg:inline-flex whitespace-nowrap items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors"
            >
              Emergency? Call 911
            </a>

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onKeyDown={(e) => {
                if (e.key === "Escape") setMenuOpen(false);
              }}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {menuOpen ? (
                  <path d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div id="mobile-menu" className="lg:hidden border-t border-gray-200 bg-white">
          <div className="px-4 py-4 space-y-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-gray-100 mt-3">
              <p className="px-3 text-xs text-gray-400 font-medium uppercase tracking-wider mb-2">
                By province
              </p>
              {PROVINCE_LINKS.map((c) => (
                <Link
                  key={c.label}
                  href={c.href}
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
