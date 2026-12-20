import Link from "next/link";
import type { ReactNode } from "react";
import { LAST_REVIEWED_DISPLAY } from "@/lib/site";

/** Shared shell for the about / policy / methodology pages. */
export function ContentPage({
  title,
  crumb,
  intro,
  children,
}: {
  title: string;
  crumb: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <nav className="text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-gray-700">Home</Link> &rsaquo; {crumb}
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight">{title}</h1>
      {intro && <p className="mt-4 text-lg text-gray-600 leading-relaxed">{intro}</p>}
      <div className="mt-10 space-y-8 text-gray-700 leading-relaxed content-page">{children}</div>
      <p className="mt-12 text-xs text-gray-500">Last reviewed {LAST_REVIEWED_DISPLAY}.</p>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
