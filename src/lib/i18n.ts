import deSlugs from "../data/i18n/de/slugs.json";
import esSlugs from "../data/i18n/es/slugs.json";
import frSlugs from "../data/i18n/fr/slugs.json";
import jaSlugs from "../data/i18n/ja/slugs.json";
import { MESSAGES, type MessageKey } from "./messages";
import { hashText } from "./tm-core";

/**
 * Languages of the site. English is the default and lives at the root (`/create/...`); every other language (Spanish, German,
 * French, Japanese) is a full mirror of the site under its own prefix (`/es/create/...`). A page has the same address in every language except for the
 * few slugs listed in `src/data/i18n/<locale>/slugs.json` (a keyword in the address of a page, for example `/es/create/traducir-imagen`).
 *
 * Words come from two places:
 *  - `t("key")`: the short texts of the chrome (header, footer, dialogs, the maker flow), written in `messages.ts` in every language;
 *  - `tr` with the English text: everything else. The English text is the key; the translation comes from the translation
 *    memory (`src/data/i18n/<locale>/tm/*.json`), which is filled by hand-translating each page (`npm run i18n:units`, `i18n:export`, `i18n:apply`). Write the English, then translate it.
 *
 * This module is safe to import from server and client code.
 */
export const LOCALES = ["en", "es", "de", "fr", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Prefix of the URLs of a language; the default language has none. */
export const LOCALE_PREFIX: Record<Locale, string> = { en: "", es: "/es", de: "/de", fr: "/fr", ja: "/ja" };
/** The name of a language in that language, for the language switch. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", es: "Español", de: "Deutsch", fr: "Français", ja: "日本語" };
/** `og:locale` value. */
export const OG_LOCALES: Record<Locale, string> = { en: "en_US", es: "es_ES", de: "de_DE", fr: "fr_FR", ja: "ja_JP" };
/** The `hreflang` value of a language. */
export const HREFLANG: Record<Locale, string> = { en: "en", es: "es", de: "de", fr: "fr", ja: "ja" };

export type { MessageKey };
export type Vars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: Vars) => string;
/** Translates an English text (`{name}` placeholders are filled from `vars`). */
export type Tr = (text: string, vars?: Vars) => string;

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** The language a URL path belongs to: `/es` and everything under it is Spanish, `/de` German, and so on; all else is English. */
export function localeFromPathname(pathname: string | null | undefined): Locale {
  if (!pathname) return DEFAULT_LOCALE;
  for (const locale of LOCALES) {
    const prefix = LOCALE_PREFIX[locale];
    if (prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`))) return locale;
  }
  return DEFAULT_LOCALE;
}

/** The home page of a language. */
export function homePath(locale: Locale): string {
  return LOCALE_PREFIX[locale] || "/";
}

/** `{name}` placeholders in a text are replaced with the matching value of `vars`. */
export function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function translate(locale: Locale, key: MessageKey, vars?: Vars): string {
  return fill(MESSAGES[locale][key], vars);
}

export function makeT(locale: Locale): Translate {
  return (key, vars) => translate(locale, key, vars);
}

/**
 * Marks an English text kept in a constant. It returns the text unchanged; the pipeline finds it and translates it, and the
 * place that shows it calls `tr(constant)`.
 */
export function msg(text: string): string {
  return text;
}

/** The translator of a language over a dictionary `{hash of English text: translation}`; English (or no dictionary) returns the text as it is. */
export function makeTr(locale: Locale, dict?: Record<string, string>, onMiss?: (text: string) => void): Tr {
  if (locale === DEFAULT_LOCALE || !dict) return (text, vars) => fill(text, vars);
  return (text, vars) => {
    const hit = dict[hashText(text)];
    if (hit === undefined) onMiss?.(text);
    return fill(hit ?? text, vars);
  };
}

type PluralBase = { [K in MessageKey]: K extends `${infer Base}.one` ? Base : never }[MessageKey];

/** "1 credit" or "3 credits": the text under `<base>.one` for 1, under `<base>.other` for any other number. `{n}` is the number. */
export function plural(t: Translate, base: PluralBase, n: number, vars?: Vars): string {
  return t(`${base}.${n === 1 ? "one" : "other"}` as MessageKey, { n, ...vars });
}

// ---- Paths ----

interface SlugMaps {
  scene?: Record<string, string>;
  style?: Record<string, string>;
  blog?: Record<string, string>;
}

const SLUGS: Record<Locale, SlugMaps> = { en: {}, es: esSlugs, de: deSlugs, fr: frSlugs, ja: jaSlugs };

/** Reverse of a slug map: the English slug of a slug in a language (`style` keys are `<maker>/<slug>`). */
function reverse(map: Record<string, string> | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(map ?? {}).map(([english, local]) => [local, english]));
}

const REVERSED = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    {
      scene: reverse(SLUGS[locale].scene),
      // `<maker>/<local slug>` to the English slug of the style.
      style: Object.fromEntries(
        Object.entries(SLUGS[locale].style ?? {}).map(([key, local]) => [`${key.split("/")[0]}/${local}`, key.split("/")[1]]),
      ),
      blog: reverse(SLUGS[locale].blog),
    },
  ]),
) as Record<Locale, { scene: Record<string, string>; style: Record<string, string>; blog: Record<string, string> }>;

/** Addresses that exist once, for every language: the API, static files, feeds, pin images. */
const NOT_LOCALIZED = /^\/(?:api|_next|images|examples|feeds|pins|text-to-image|image-to-image)(?:\/|$)/;

function splitPath(path: string): { pathname: string; rest: string } {
  const match = /^([^?#]*)(.*)$/.exec(path);
  return { pathname: match?.[1] ?? path, rest: match?.[2] ?? "" };
}

function isNotLocalized(pathname: string): boolean {
  if (NOT_LOCALIZED.test(pathname)) return true;
  const last = pathname.split("/").pop() ?? "";
  return last.includes(".");
}

function mapSlugs(segments: string[], locale: Locale, direction: "out" | "in"): string[] {
  if (segments[0] === "create" && segments.length >= 2) {
    const [, scene, style] = segments;
    if (direction === "out") {
      const maps = SLUGS[locale];
      return ["create", maps.scene?.[scene] ?? scene, ...(style ? [maps.style?.[`${scene}/${style}`] ?? style] : []), ...segments.slice(3)];
    }
    const maps = REVERSED[locale];
    const englishScene = maps.scene[scene] ?? scene;
    return ["create", englishScene, ...(style ? [maps.style[`${englishScene}/${style}`] ?? style] : []), ...segments.slice(3)];
  }
  if (segments[0] === "blog" && segments.length === 2) {
    const map = direction === "out" ? SLUGS[locale].blog : REVERSED[locale].blog;
    return ["blog", map?.[segments[1]] ?? segments[1]];
  }
  return segments;
}

/**
 * The address of a page in a language. Takes the English address (`/create/translate-text-in-image`, an address that already
 * has the prefix of the language is left alone) and returns `/es/create/traducir-imagen`. Links to files, the API and feeds,
 * external links and anchors come back unchanged.
 */
export function localizePath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !path.startsWith("/") || path.startsWith("//")) return path;
  const { pathname, rest } = splitPath(path);
  if (isNotLocalized(pathname)) return path;
  const prefix = LOCALE_PREFIX[locale];
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return path;
  const segments = mapSlugs(pathname.split("/").filter(Boolean), locale, "out");
  return `${prefix}${segments.length > 0 ? `/${segments.join("/")}` : ""}${rest}`;
}

/** The language of an address and the English address of the same page (`/es/create/traducir-imagen` is `/create/translate-text-in-image`). */
export function delocalizePath(path: string): { locale: Locale; path: string } {
  const { pathname, rest } = splitPath(path);
  const locale = localeFromPathname(pathname);
  if (locale === DEFAULT_LOCALE) return { locale, path };
  const inside = pathname.slice(LOCALE_PREFIX[locale].length);
  const segments = mapSlugs(inside.split("/").filter(Boolean), locale, "in");
  return { locale, path: `/${segments.join("/")}${rest}` };
}

/** The same page in another language, from an address in any language. */
export function pathInLocale(path: string, locale: Locale): string {
  const { path: english } = delocalizePath(path);
  return locale === DEFAULT_LOCALE ? english : localizePath(english, locale);
}
