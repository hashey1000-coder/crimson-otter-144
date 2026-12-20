import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// No analytics or advertising scripts yet. When they are added, add a consent
// banner and update the privacy and cookie policies at the same time.

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  verification: { google: "-6vx-60YHD9E1KG89HoUHUqtO7NRAsZXqsqYAPrfwSI" },
  title: {
    default: "ER Wait Times in Canada: Live Emergency Department Waits by Hospital",
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Live emergency room wait times for Canadian hospitals that publish them, in one place: Alberta, British Columbia, Manitoba, Quebec, Nova Scotia, New Brunswick and parts of Ontario. Each figure is labelled with what it actually measures.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "en_CA",
    siteName: SITE_NAME,
    title: "ER Wait Times in Canada, by Hospital",
    description:
      "Official emergency department wait figures from Canadian health authorities, in one place and clearly labelled.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ER Wait Times in Canada, by Hospital",
    description: "Official emergency department wait figures from Canadian health authorities, in one place.",
  },
  robots: {
    index: true,
    follow: true,
  },
  // No `alternates.canonical` here: a canonical in the root layout would be
  // inherited by every page. Each page sets its own.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" data-scroll-behavior="smooth" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-gray-50 text-gray-900">
        <Header builtAt={new Date().toISOString()} />
        <main className="flex-1">{children}</main>
        <Footer />
        <ScrollToTop />
      </body>
    </html>
  );
}
