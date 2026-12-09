import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { listLocalizedParams, resolvePage, type ResolvedPage } from "@/components/views/router";
import { validateInternalLinks } from "@/lib/links";
import { DEFAULT_LOCALE, delocalizePath, isLocale, LOCALES, type Locale } from "@/lib/i18n";
import { logLocalizedIndexability } from "@/lib/localized";

/** Every page of the site in every language but English, built ahead of time. Anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  logLocalizedIndexability();
  // Fails the production build when any content file links to a page that does not exist.
  validateInternalLinks();
  return LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).flatMap((locale) => listLocalizedParams(locale));
}

type Params = Promise<{ locale: string; path?: string[] }>;

async function find(params: Params): Promise<{ locale: Locale; page: ResolvedPage } | undefined> {
  const { locale, path = [] } = await params;
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) return undefined;
  const english = delocalizePath(`/${locale}${path.length > 0 ? `/${path.join("/")}` : ""}`).path;
  const page = resolvePage(english, locale);
  return page ? { locale, page } : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await find(params);
  return found ? found.page.metadata() : {};
}

export default async function TranslatedPage({ params }: { params: Params }) {
  const found = await find(params);
  if (!found) notFound();
  return found.page.render();
}
