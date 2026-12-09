import type { Metadata } from "next";

import type { Locale } from "@/lib/i18n";
import { localizePath } from "@/lib/i18n";
import { getTr } from "@/lib/tm";

/**
 * The legal pages (privacy policy, terms, acceptable use policy) exist in English only: they are legal texts that a machine
 * translation must not stand in for. Their address exists in every language so that a link never drops a visitor back to
 * English, and the translated address says so above the text.
 */
export type LegalPage = "privacy" | "terms" | "aup";

const PAGES = {
  privacy: () => import("@/app/privacy/page"),
  terms: () => import("@/app/terms/page"),
  aup: () => import("@/app/aup/page"),
};

export async function legalMetadata(locale: Locale, page: LegalPage): Promise<Metadata> {
  const { metadata } = await PAGES[page]();
  if (locale === "en") return metadata;
  const path = localizePath(`/${page}`, locale);
  return {
    ...metadata,
    alternates: { canonical: path },
    // The text is the English one: the translated address is not offered to search engines.
    robots: { index: false, follow: true },
    openGraph: { ...metadata.openGraph, url: path },
  };
}

export async function LegalView({ locale, page }: { locale: Locale; page: LegalPage }) {
  const { default: Page } = await PAGES[page]();
  const tr = getTr(locale);
  return (
    <>
      {locale !== "en" && (
        <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6">
          <p lang="en" className="rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm leading-relaxed text-ink-700">
            <span lang={locale}>
              {tr("This document is available in English only. It is a legal text, and the English version is the one that applies.")}
            </span>
          </p>
        </div>
      )}
      <div lang="en">
        <Page />
      </div>
    </>
  );
}
