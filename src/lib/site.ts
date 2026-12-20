/**
 * Central, single-source-of-truth site identity and trust metadata.
 *
 * Keep claims honest: ER Wait Times Canada is an independent, automated
 * aggregator run as a solo project, not a medical editorial board, and it is
 * not affiliated with any government or health authority.
 */
export const SITE_NAME = "ER Wait Times Canada";

/** Production domain (a .com, so Canada targeting is explicit: lang en-CA + hreflang en-CA). */
export const SITE_URL = "https://erwaittimescanada.com";

/**
 * Published contact address. PLACEHOLDER: create this mailbox (or change it)
 * before launch so mail is actually received.
 */
export const CONTACT_EMAIL = "contact@erwaittimescanada.com";

/** ISO date the editorial/policy content was last genuinely reviewed. */
export const LAST_REVIEWED_ISO = "2026-12-14";
/** Human-readable form of LAST_REVIEWED_ISO. */
export const LAST_REVIEWED_DISPLAY = "December 14, 2026";

/**
 * Per-page alternates: self-referencing canonical plus an en-CA hreflang
 * (and x-default) so search engines treat the .com as Canada-targeted.
 * Child `alternates` replace the parent's, so every page must use this.
 */
export function alternatesFor(path: string) {
  return { canonical: path, languages: { "en-CA": path, "x-default": path } };
}
