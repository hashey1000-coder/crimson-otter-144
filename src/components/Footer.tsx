import Link from "next/link";
import { PROVINCES } from "@/lib/provinces";
import { SITE_NAME } from "@/lib/site";

const FEATURED = [
  { slug: "foothills-medical-centre", name: "Foothills Medical Centre" },
  { slug: "vancouver-general-hospital", name: "Vancouver General Hospital" },
  { slug: "st-boniface-hospital", name: "St. Boniface Hospital" },
  { slug: "hamilton-general-hospital", name: "Hamilton General Hospital" },
  { slug: "sunnybrook-health-sciences-centre", name: "Sunnybrook" },
];

export function Footer() {
  return (
    <footer className="bg-[#12355B] text-white border-t border-white/20 mt-12">
      <div className="mx-auto w-full px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="py-16 md:py-20 grid grid-cols-2 md:grid-cols-4 gap-10">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Hospitals</h2>
            <ul className="space-y-2.5 text-sm text-white/75">
              {FEATURED.map((h) => (
                <li key={h.slug}>
                  <Link href={`/hospitals/${h.slug}`} className="hover:text-white transition-colors">
                    {h.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/hospitals" className="hover:text-white transition-colors font-medium">
                  All hospitals &rarr;
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Provinces</h2>
            <ul className="space-y-2.5 text-sm text-white/75">
              {PROVINCES.filter((p) => ["AB", "BC", "MB", "ON", "QC", "NS"].includes(p.code)).map((p) => (
                <li key={p.code}>
                  <Link href={`/provinces/${p.slug}`} className="hover:text-white transition-colors">
                    {p.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/provinces" className="hover:text-white transition-colors font-medium">
                  All provinces and territories &rarr;
                </Link>
              </li>
              <li>
                <Link href="/cities" className="hover:text-white transition-colors font-medium">
                  ER wait times by city &rarr;
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Resources</h2>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li><Link href="/map" className="hover:text-white transition-colors">ER wait map</Link></li>
              <li><Link href="/compare" className="hover:text-white transition-colors">Compare hospitals</Link></li>
              <li><Link href="/guides" className="hover:text-white transition-colors">Patient guides</Link></li>
              <li><Link href="/guides/er-or-walk-in-clinic" className="hover:text-white transition-colors">ER, urgent care or walk-in?</Link></li>
              <li><Link href="/guides/triage-ctas-explained" className="hover:text-white transition-colors">How ER triage works</Link></li>
              <li><Link href="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white mb-4">In an emergency</h2>
            <p className="text-sm text-white/75 leading-relaxed">
              Life-threatening? Call <strong className="text-white">911</strong> now.
            </p>
            <p className="text-sm text-white/75 mt-3 leading-relaxed">
              Not sure where to go? Most provinces run a free nurse health line on{" "}
              <strong className="text-white">811</strong>. See our{" "}
              <Link href="/guides/health-lines-by-province" className="underline hover:text-white">
                health lines guide
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="py-6 border-t border-white/20">
          <div className="bg-white/10 rounded-xl p-5 text-xs text-white/70 leading-relaxed">
            <p className="font-semibold text-white/90 mb-1">Important notice</p>
            <p>
              {SITE_NAME} is an independent project. It is{" "}
              <strong className="text-white/90">not operated, endorsed by or affiliated with any government, health authority or hospital</strong>.
              Nothing on this site is medical advice.
            </p>
            <p className="mt-2">
              Figures come from health authorities&apos; own public pages and open data. Sources measure different
              things (an estimated wait to see a doctor, a 90th-percentile wait, a six-hour average, a prediction), so
              every figure is labelled. Queues change quickly and a figure may not match what you find when you arrive.
            </p>
          </div>
        </div>

        <nav
          aria-label="About and policies"
          className="py-6 border-t border-white/20 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/75"
        >
          {[
            { href: "/about", label: "About" },
            { href: "/methodology", label: "Methodology" },
            { href: "/data-sources", label: "Data sources" },
            { href: "/editorial-policy", label: "Editorial policy" },
            { href: "/medical-disclaimer", label: "Medical disclaimer" },
            { href: "/privacy-policy", label: "Privacy policy" },
            { href: "/cookie-policy", label: "Cookie policy" },
            { href: "/terms", label: "Terms" },
            { href: "/contact", label: "Contact" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white transition-colors">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="py-6 border-t border-white/20 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <div className="flex flex-wrap items-center gap-4">
            <strong className="text-white/70">Not medical advice.</strong>
            <span>Life-threatening emergency? Call 911.</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-extrabold text-white text-sm">ER</span>
            <span className="font-bold text-white/80 text-sm">Wait Times</span>
            <span className="font-medium text-white/60 text-sm">Canada</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
