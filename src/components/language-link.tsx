"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";

import { HREFLANG, LOCALE_NAMES, LOCALES, pathInLocale } from "@/lib/i18n";

import { useLocale } from "./locale-provider";

/**
 * The languages of the site, each linking to the same page in that language (the pages mirror each other, so it is the address of
 * the page in that language); the language of the page is shown as plain text. It does not use the site's `Link`, which would
 * keep the visitor in the language of the page. Every language is named in itself so that its readers find it.
 */
export function LanguageLinks({ className }: { className: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {LOCALES.map((target) => (
        <li key={target}>
          {target === locale ? (
            <span lang={HREFLANG[target]} aria-current="true" className="font-semibold text-ink-900">
              {LOCALE_NAMES[target]}
            </span>
          ) : (
            <NextLink href={pathInLocale(pathname ?? "/", target)} hrefLang={HREFLANG[target]} lang={HREFLANG[target]} className={className}>
              {LOCALE_NAMES[target]}
            </NextLink>
          )}
        </li>
      ))}
    </ul>
  );
}
