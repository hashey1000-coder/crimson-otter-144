import type { MetadataRoute } from "next";
import { getAllHospitalsWithWaits } from "@/lib/data/hospitals";
import { PROVINCES } from "@/lib/provinces";
import { SITE_URL } from "@/lib/site";
import { GUIDES } from "@/lib/guides";
import { getCities } from "@/lib/data/cities";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL;
  const now = new Date();

  // URLs carry trailing slashes to match the canonical form (trailingSlash:
  // true) — slash-less entries 301 on the live server, so a slash-less
  // sitemap would contain only redirecting, non-canonical URLs.
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/hospitals/`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/map/`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/compare/`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/provinces/`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/cities/`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/near-me/`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/guides/`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/faq/`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/methodology/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/data-sources/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/editorial-policy/`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/medical-disclaimer/`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/contact/`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/privacy-policy/`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/cookie-policy/`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/terms/`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];

  const hospitals = getAllHospitalsWithWaits();
  const hospitalPages: MetadataRoute.Sitemap = hospitals.map((h) => ({
    url: `${baseUrl}/hospitals/${h.slug}/`,
    lastModified: now,
    changeFrequency: "hourly" as const,
    priority: 0.8,
  }));

  const regionPages: MetadataRoute.Sitemap = PROVINCES.map((p) => ({
    url: `${baseUrl}/provinces/${p.slug}/`,
    lastModified: now,
    changeFrequency: "hourly" as const,
    priority: 0.7,
  }));

  const cityPages: MetadataRoute.Sitemap = getCities().map((c) => ({
    url: `${baseUrl}/cities/${c.slug}/`,
    lastModified: now,
    changeFrequency: "hourly" as const,
    priority: 0.8,
  }));

  const guidePages: MetadataRoute.Sitemap = GUIDES.map((g) => ({
    url: `${baseUrl}/guides/${g.slug}/`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // Self-referencing en-CA hreflang on every URL (the site is a .com aimed at Canada).
  return [...staticPages, ...hospitalPages, ...regionPages, ...cityPages, ...guidePages].map((e) => ({
    ...e,
    alternates: { languages: { "en-CA": e.url } },
  }));
}
