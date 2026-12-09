import "server-only";

import fs from "node:fs";
import path from "node:path";

import { DEFAULT_LOCALE, makeTr, type Locale, type Tr } from "./i18n";
import { hashText, KIND_DOMAIN, mapStrings, TRANSLATABLE, type DataKind } from "./tm-core";

/**
 * The translation memory, on the server. `src/data/i18n/<locale>/tm/<domain>.json` maps the hash of an English text to its
 * translation (written by hand, page by page: `npm run i18n:apply`). Data files (makers, guides, tools...) are translated whole by
 * `localizeData`; the texts written in the code are translated one by one by `getTr`.
 */
const dictionaries = new Map<string, Record<string, string>>();

export function tmDict(locale: Locale, domain: string): Record<string, string> {
  const key = `${locale}/${domain}`;
  let dict = dictionaries.get(key);
  if (!dict) {
    const file = path.join(process.cwd(), "src", "data", "i18n", locale, "tm", `${domain}.json`);
    dict = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>) : {};
    dictionaries.set(key, dict);
  }
  return dict;
}

export interface Localized<T> {
  data: T;
  /** English texts of the data that have no translation yet; the page would show them in English. */
  gaps: string[];
}

const results = new WeakMap<object, Map<string, Localized<unknown>>>();

/**
 * A copy of a data object with its words (see `TRANSLATABLE` in tm-core) in another language. A text without a translation
 * stays English and is listed in `gaps`, so the page can stay out of the index until the pipeline has run.
 * The result is cached on the object, so asking twice costs nothing.
 */
export function localizeData<T extends object>(kind: DataKind, data: T, locale: Locale): Localized<T> {
  if (locale === DEFAULT_LOCALE) return { data, gaps: [] };
  const key = `${locale}/${kind}`;
  let perObject = results.get(data);
  if (!perObject) {
    perObject = new Map();
    results.set(data, perObject);
  }
  const cached = perObject.get(key);
  if (cached) return cached as Localized<T>;
  const dict = tmDict(locale, KIND_DOMAIN[kind]);
  const gaps = new Set<string>();
  const localized = mapStrings(data, TRANSLATABLE[kind], (text) => {
    const hit = dict[hashText(text)];
    if (hit === undefined) {
      gaps.add(text);
      return text;
    }
    return hit;
  });
  const result = { data: localized, gaps: [...gaps] };
  perObject.set(key, result);
  return result;
}

const reported = new Set<string>();

/**
 * The translator of the texts written in the code (`tr` with the English text) for server components. A text with no translation
 * is shown in English and reported once in the build log; translate that page by hand (`npm run i18n:units -- --todo`).
 */
export function getTr(locale: Locale): Tr {
  return makeTr(locale, tmDict(locale, "ui"), (text) => {
    if (reported.has(text)) return;
    reported.add(text);
    console.warn(`[i18n] no ${locale} translation for: ${text.slice(0, 100)}`);
  });
}
