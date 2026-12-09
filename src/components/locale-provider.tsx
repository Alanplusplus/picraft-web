"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";

import { DEFAULT_LOCALE, HREFLANG, localeFromPathname, makeT, makeTr, type Locale, type Tr, type Translate } from "@/lib/i18n";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);
const DictContext = createContext<Record<string, string> | undefined>(undefined);

/**
 * Tells every client component which language the page is in. The language comes from the URL (`/es/...` is Spanish),
 * so one root layout serves every language and a prerendered page already carries the right text.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = localeFromPathname(usePathname());
  // The server renders `<html lang="en">` for every page (one root layout serves all languages); the browser, screen readers and
  // translation prompts learn the language of the page here.
  useEffect(() => {
    document.documentElement.lang = HREFLANG[locale];
  }, [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Hands the translations of the interface texts (`tr("...")`) to the client components below it. Used by the layout of a translated language. */
export function DictProvider({ dict, children }: { dict: Record<string, string>; children: ReactNode }) {
  return <DictContext.Provider value={dict}>{children}</DictContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** The short texts of the chrome (`messages.ts`). Works everywhere, also in the header and footer. */
export function useT(): Translate {
  const locale = useLocale();
  return useMemo(() => makeT(locale), [locale]);
}

/**
 * Translates English interface text (`tr("Save")`) in a page's client components. Only for components inside a page: the header,
 * the footer and the other parts of the root layout sit outside the translation dictionary and use `useT()`.
 */
export function useTr(): Tr {
  const locale = useLocale();
  const dict = useContext(DictContext);
  return useMemo(() => makeTr(locale, dict), [locale, dict]);
}

/** A wrapper that marks the text inside as written in the language of the page (`<html lang>` stays the default language). */
export function LocaleFrame({ children }: { children: ReactNode }) {
  return (
    <div lang={useLocale()} className="contents">
      {children}
    </div>
  );
}

/** Shows the element made for the language of the page, so a server layout can hand over one version per language. */
export function ByLocale({ by }: { by: Record<Locale, ReactNode> }) {
  return <>{by[useLocale()]}</>;
}
