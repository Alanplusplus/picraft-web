"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";

import { HREFLANG, LOCALE_NAMES, pathInLocale, type Locale } from "@/lib/i18n";

import { useLocale } from "./locale-provider";

/**
 * The link to the same page in the other language. Pages mirror each other, so it is the address of the page in that
 * language. It does not use the site's `Link`, which would keep the visitor in the language of the page.
 */
export function LanguageLink({ className }: { className: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const target: Locale = locale === "en" ? "es" : "en";
  return (
    <NextLink
      href={pathInLocale(pathname ?? "/", target)}
      hrefLang={HREFLANG[target]}
      lang={HREFLANG[target]}
      className={className}
    >
      {LOCALE_NAMES[target]}
    </NextLink>
  );
}
