import { msg } from "./i18n";

export const SITE_NAME = "PiCraft";
/**
 * Public origin of the site. It must be the host that actually serves pages (www.picraft.ai):
 * the bare picraft.ai answers with a 301 to www, and a canonical, sitemap or og:url pointing at a
 * redirecting URL makes Google report "Page with redirect" and ignore the canonical.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.picraft.ai").replace(/\/$/, "");
export const SUPPORT_EMAIL = "support@picraft.ai";
export const TAGLINE = msg("AI image tools for real jobs.");
/** Year the site launched, shown in the footer. A fixed year avoids a value frozen at build time. */
export const COPYRIGHT_YEAR = 2026;

/** Shown on the legal pages and used as `dateModified`. Update it whenever the wording changes. */
export const LEGAL_UPDATED = "November 30, 2026";
export const LEGAL_UPDATED_ISO = "2026-11-30";

/** Generated files are deleted after this many days (enforced by `backend/scripts/set_oss_lifecycle.py`). */
export const FILE_RETENTION_DAYS = 90;

/** Photos a visitor uploads as references are deleted after this many days (`set_oss_lifecycle.py --upload-days`). */
export const UPLOAD_RETENTION_DAYS = 7;

/** The youngest age allowed to use PiCraft. Payment providers do not allow services aimed at minors. */
export const MIN_AGE = 18;

/**
 * The models that make the images, named as the Acceptable Use Policy, the Terms and the About page must name them.
 * Keep in step with backend/app/services/engines.py.
 */
export const MODEL_DISCLOSURE = "Nano Banana 2.1 (Google) and GPT Image 2.6 (OpenAI)";

/** How long records of Prompt Sift verdicts are kept (the backend's MODERATION_LOG_RETENTION_DAYS). */
export const SAFETY_LOG_RETENTION_DAYS = 90;

/** What the Acceptable Use Policy promises about reports and appeals. The people running PiCraft must keep to it. */
export const REPORT_URGENT_HOURS = 24;
export const REPORT_REPLY_BUSINESS_DAYS = 3;
export const APPEAL_REPLY_BUSINESS_DAYS = 5;

/** Optional operator details. Set them in the environment and they appear in the legal pages. */
export const LEGAL_ENTITY = process.env.NEXT_PUBLIC_LEGAL_ENTITY ?? "";
export const LEGAL_ADDRESS = process.env.NEXT_PUBLIC_LEGAL_ADDRESS ?? "";
export const GOVERNING_LAW = process.env.NEXT_PUBLIC_GOVERNING_LAW ?? "";

/** Optional integrations. Each one is switched on only when its environment variable is set. */
export const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "";
export const PLAUSIBLE_SRC = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC || "https://plausible.io/js/script.js";
/** Google Analytics 4 measurement ID. Set the variable to an empty string to switch Google Analytics off. */
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-DZJL4E7P9L";
export const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? "";
export const BING_SITE_VERIFICATION = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? "";
/** Content of the Pinterest `p:domain_verify` meta tag, used to claim the website on Pinterest. */
export const PINTEREST_VERIFICATION = process.env.NEXT_PUBLIC_PINTEREST_VERIFICATION ?? "";

/**
 * Public social profiles. A profile is linked in the footer and listed in the structured data once its URL
 * is set, so the page never points at an account that does not exist. Use the full profile URL, for example
 * `https://www.linkedin.com/company/picraft-ai`. The variables are NEXT_PUBLIC_SOCIAL_PINTEREST, _X, _LINKEDIN,
 * _YOUTUBE, _GITHUB and _INSTAGRAM.
 */
export const SOCIAL_PROFILES: { name: string; url: string }[] = [
  { name: "Pinterest", url: process.env.NEXT_PUBLIC_SOCIAL_PINTEREST ?? "" },
  { name: "X", url: process.env.NEXT_PUBLIC_SOCIAL_X ?? "" },
  { name: "LinkedIn", url: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN ?? "" },
  { name: "YouTube", url: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE ?? "" },
  { name: "GitHub", url: process.env.NEXT_PUBLIC_SOCIAL_GITHUB ?? "" },
  { name: "Instagram", url: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM ?? "" },
  // PiCraft's own public listing; it exists, so it is not behind an environment variable.
  { name: "TAAFT", url: "https://theresanaiforthat.com/@picraftai/" },
].filter((profile) => profile.url);

export type CategoryId = "trends" | "photos" | "edits" | "print" | "creators" | "merch";

export interface Category {
  id: CategoryId;
  /** URL segment of the category page, `/categories/<slug>`. */
  slug: string;
  name: string;
  description: string;
}

export const CATEGORIES: Category[] = [
  {
    id: "trends",
    slug: "photo-trends",
    name: msg("Photo trends"),
    description: msg("Turn one photo into a trending look, sized for full-screen vertical, Pinterest and feed posts."),
  },
  {
    id: "photos",
    slug: "product-and-listing-photos",
    name: msg("Photos to spec"),
    description: msg("Product shots and listing photos that follow marketplace and MLS rules."),
  },
  {
    id: "edits",
    slug: "edit-text-in-pictures",
    name: msg("Text in pictures"),
    description: msg("Change, translate or remove the words in a picture you already have, in the same style."),
  },
  {
    id: "print",
    slug: "invitations-and-print",
    name: msg("Invitations & print"),
    description: msg("Invitations, menus, flyers and business cards with your details typeset and print files ready."),
  },
  {
    id: "creators",
    slug: "creator-graphics",
    name: msg("Creators & social"),
    description: msg("Thumbnails, banners and covers at the exact size each platform expects."),
  },
  {
    id: "merch",
    slug: "stickers-and-merch",
    name: msg("Stickers & merch"),
    description: msg("Transparent, print-ready artwork for stickers and print-on-demand products."),
  },
];

export function categoryPath(id: CategoryId): string {
  const category = CATEGORIES.find((c) => c.id === id);
  return category ? `/categories/${category.slug}` : "/create";
}

/** Date format used for "Updated" lines on guides and posts. */
export function formatDate(iso: string, locale = "en"): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === "en" ? "en-US" : locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
