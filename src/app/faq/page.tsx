import { alternatesFor } from "@/lib/site";
import Link from "next/link";
import { FAQ } from "@/components/FAQ";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ER Wait Times FAQ: Common Questions",
  description: "Answers about Canadian ER wait figures: where they come from, why provinces differ, triage, 911, 811 health lines and urgent care.",
  alternates: alternatesFor("/faq/"),
};

export default function FAQPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo; FAQ
      </nav>

      <div className="mb-10">
        <h1 className="text-3xl font-bold text-gray-900">
          Questions and answers
        </h1>
        <p className="mt-2 text-gray-600 max-w-2xl">
          Short answers about Canadian ER wait figures, triage and choosing the
          right service. For deeper dives, see
          our{" "}
          <Link href="/guides" className="text-[#12355B] hover:underline">
            patient guides
          </Link>
          .
        </p>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <FAQ />
        </div>

        <aside className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">Popular guides</h2>
            <div className="space-y-3">
              {[
                { href: "/guides/er-or-walk-in-clinic", t: "ER, urgent care or walk-in clinic?" },
                { href: "/guides/triage-ctas-explained", t: "How ER triage (CTAS) works" },
                { href: "/guides/health-lines-by-province", t: "Health lines by province" },
              ].map((g) => (
                <Link
                  key={g.href}
                  href={g.href}
                  className="block p-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all"
                >
                  <p className="text-sm font-medium text-gray-900">{g.t}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-red-50 rounded-2xl border border-red-200 p-6">
            <h2 className="font-semibold text-red-900 mb-2">Emergency?</h2>
            <p className="text-sm text-red-800">
              In a life-threatening emergency, call <strong>911</strong>. For
              advice from a nurse, call your province&apos;s health line (811 in
              most provinces).
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
