import type { Metadata } from "next";

import { DEFAULT_LOCALE, localizePath, OG_LOCALES, type Locale } from "./i18n";
import { hreflangFor, isPageIndexable } from "./localized";
import { SITE_NAME, TAGLINE } from "./site";

export const DEFAULT_TITLE = `${SITE_NAME} – AI Image Generator for Photos, Invites & Stickers`;
export const DEFAULT_DESCRIPTION =
  "Ready-made AI makers for photo trends, invitations, YouTube thumbnails, stickers, product photos and more, each with the right size and file format. Free to try, no account needed.";

/**
 * Fallback share image for pages without an `opengraph-image` file of their own.
 * A page-level `openGraph` drops the image inherited from the root segment, so it is set explicitly.
 * Pages whose segment has an `opengraph-image` file (home, makers) use that one instead.
 */
const DEFAULT_SHARE_IMAGE = [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE_NAME}: ${TAGLINE}` }];

interface PageMeta {
  /** Page title. The site name is appended by the title template. */
  title?: string;
  /** Use instead of `title` when the page title must not get the site-name suffix. */
  absoluteTitle?: string;
  description: string;
  /** The English path of the page (for example `/create/book-cover-maker`), also when `locale` is another language: the canonical URL and `og:url` get the prefix. */
  path: string;
  /** The language the page is shown in. Default: English. */
  locale?: Locale;
  noindex?: boolean;
  /**
   * Set it on pages whose route segment has its own `opengraph-image` file. An explicit `images`
   * list would take priority over that file, so the default image is left out.
   */
  ownShareImage?: boolean;
  /** Path of an RSS feed to advertise with `<link rel="alternate" type="application/rss+xml">`. */
  feed?: string;
}

/**
 * Builds the metadata for a page, including canonical, Open Graph and Twitter fields.
 * A page-level `openGraph` replaces the layout's object instead of merging with it,
 * so every page goes through this helper to keep `siteName`, `type` and `locale`.
 * The share image comes from the `opengraph-image` file of the nearest route segment.
 */
export function pageMetadata({ title, absoluteTitle, description, path: englishPath, locale = DEFAULT_LOCALE, noindex: forcedNoindex, ownShareImage, feed }: PageMeta): Metadata {
  const path = localizePath(englishPath, locale);
  // A page is held back when its own rules say so, or when its words are not all translated yet.
  const noindex = forcedNoindex || !isPageIndexable(englishPath, locale);
  const socialTitle = absoluteTitle ?? (title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE);
  // Next.js checks whether the `images` key exists, so with `ownShareImage` the key must be left out
  // entirely. `images: undefined` would still count as set and hide the segment's `opengraph-image` file.
  // Translated pages are served by one shared route that has no share image of its own, so they use the default one.
  const images = ownShareImage && locale === DEFAULT_LOCALE ? {} : { images: DEFAULT_SHARE_IMAGE };
  // The same page in other languages, told to search engines from both sides (each version lists all of them).
  const languages = noindex ? undefined : hreflangFor(englishPath);
  return {
    title: absoluteTitle ? { absolute: absoluteTitle } : title,
    description,
    alternates: {
      canonical: path,
      ...(languages ? { languages } : {}),
      ...(feed ? { types: { "application/rss+xml": feed } } : {}),
    },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: OG_LOCALES[locale],
      title: socialTitle,
      description,
      url: path,
      ...images,
    },
    twitter: { card: "summary_large_image", title: socialTitle, description, ...images },
  };
}
