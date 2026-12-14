/**
 * The shared base of the translation memory (TM). It has no imports, so the build scripts under `scripts/i18n/` can load
 * it straight with Node, and the server code of the site uses the very same functions: what the script puts in the TM is
 * what the page looks up.
 *
 * Every text is found by the hash of its English wording. When the English text changes, the hash changes, the old
 * translation is no longer used and the pipeline translates the new text; a text that did not change keeps its translation.
 */

/** A short stable hash (cyrb53, base 36) of an English text. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Text with no letters in it (a price, a size, "x") needs no translation. */
export function needsTranslation(text: string): boolean {
  return /\p{L}{2}/u.test(text);
}

/** The kinds of data file whose words are translated, and the folder of the TM each one is kept in. */
export type DataKind = "scene" | "content" | "examples" | "styles" | "guide" | "category" | "hub" | "tool";

export const KIND_DOMAIN: Record<DataKind, string> = {
  scene: "scenes",
  content: "scenes",
  examples: "scenes",
  styles: "styles",
  guide: "guides",
  category: "categories",
  hub: "hubs",
  tool: "tools",
};

/**
 * Which strings of a data file are words for readers. A path names a key (`a.b`), any item of an array (`[]`) and, with
 * `*`, any key. Everything else (prompts, field keys, option values, slugs, URLs, ids, image paths, sources) stays as is.
 */
export const TRANSLATABLE: Record<DataKind, string[]> = {
  scene: [
    "name",
    "summary",
    "badge",
    "seo.title",
    "seo.description",
    "seo.h1",
    "seo.intro[]",
    "fields[].label",
    "fields[].help",
    "fields[].placeholder",
    "fields[].options[].label",
    "outputs[].label",
    "specs.heading",
    "specs.columns[]",
    "specs.rows[][]",
    "specs.notes[]",
    "steps[].title",
    "steps[].description",
    "faq[].q",
    "faq[].a",
  ],
  content: [
    "overview.heading",
    "overview.paragraphs[]",
    "whatYouGet[].title",
    "whatYouGet[].description",
    "useCases[].title",
    "useCases[].description",
    "styleGuide.heading",
    "styleGuide.intro",
    "styleGuide.items[].title",
    "styleGuide.items[].description",
    "tips[].title",
    "tips[].description",
    "checklist.heading",
    "checklist.items[]",
    "limits[]",
  ],
  examples: ["items[].alt", "items[].beforeAlt"],
  styles: [
    "collection",
    "styles[].label",
    "styles[].seo.title",
    "styles[].seo.description",
    "styles[].seo.h1",
    "styles[].summary",
    "styles[].intro[]",
    "styles[].bestFor[].title",
    "styles[].bestFor[].description",
    "styles[].designNotes[].title",
    "styles[].designNotes[].description",
    "styles[].tryThese[]",
    "styles[].promptTry.notes[]",
    "styles[].faq[].q",
    "styles[].faq[].a",
  ],
  guide: [
    "topic",
    "title",
    "h1",
    "description",
    "summary",
    "hero.alt",
    "hero.caption",
    "sections[].heading",
    "sections[].paragraphs[]",
    "sections[].items[]",
    "sections[].after[]",
    "sections[].prompts[]",
    "sections[].images[].alt",
    "sections[].images[].caption",
    "sections[].table.caption",
    "sections[].table.columns[]",
    "sections[].table.rows[][]",
    "faq[].q",
    "faq[].a",
  ],
  category: [
    "*.seo.title",
    "*.seo.description",
    "*.seo.h1",
    "*.intro[]",
    "*.sections[].heading",
    "*.sections[].paragraphs[]",
    "*.sections[].items[]",
    "*.faq[].q",
    "*.faq[].a",
  ],
  hub: [
    "seo.title",
    "seo.description",
    "seo.h1",
    "definition",
    "steps[].title",
    "steps[].description",
    "groups[].heading",
    "groups[].intro",
    "groups[].items[].note",
    "limits[]",
    "faq[].q",
    "faq[].a",
  ],
  tool: [
    "prompt",
    "title",
    "h1",
    "description",
    "summary",
    "blurb",
    "sections[].heading",
    "sections[].paragraphs[]",
    "sections[].items[]",
    "sections[].after[]",
    "nextStep.text",
    "presets[].label",
    "presets[].group",
    "presets[].bytesNote",
    "presets[].notes[]",
    "presets[].zones[].label",
    "samples[].label",
    "samples[].alt",
    "samples[].beforeAlt",
    "samples[].afterAlt",
    "samples[].images[].alt",
    // The text reader's examples: the words of the picture and of the summary are the tool's own output and stay as they are.
    "readings[].label",
    "readings[].alt",
    "faq[].q",
    "faq[].a",
  ],
};

const compiled = new Map<string, RegExp[]>();

function compile(patterns: string[]): RegExp[] {
  const key = patterns.join("|");
  let regexes = compiled.get(key);
  if (!regexes) {
    regexes = patterns.map((pattern) => {
      const source = pattern
        .split(/(\[\]|\*)/)
        .map((part) => (part === "[]" ? "\\[\\]" : part === "*" ? "[^.\\[\\]]+" : part.replace(/[.*+?^${}()|\\]/g, "\\$&")))
        .join("");
      return new RegExp(`^${source}$`);
    });
    compiled.set(key, regexes);
  }
  return regexes;
}

/** Calls `visit` on every translatable string of `data` and returns a copy with what `visit` returns put in its place. */
export function mapStrings<T>(data: T, patterns: string[], visit: (text: string, path: string) => string): T {
  const regexes = compile(patterns);
  const walk = (value: unknown, path: string): unknown => {
    if (typeof value === "string") {
      return needsTranslation(value) && regexes.some((regex) => regex.test(path)) ? visit(value, path) : value;
    }
    if (Array.isArray(value)) return value.map((item) => walk(item, `${path}[]`));
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item, path ? `${path}.${key}` : key)]));
    }
    return value;
  };
  return walk(data, "") as T;
}

/** The translatable strings of a data file, each once, in the order they appear. */
export function collectStrings(data: unknown, kind: DataKind): string[] {
  const seen = new Set<string>();
  mapStrings(data, TRANSLATABLE[kind], (text) => {
    seen.add(text);
    return text;
  });
  return [...seen];
}

/** Which kind of data a file under `src/data` is, from its path relative to that folder; undefined for files that are not translated. */
export function kindOfDataFile(relative: string): DataKind | undefined {
  const parts = relative.split("/");
  const name = parts[parts.length - 1] ?? "";
  if (!name.endsWith(".json")) return undefined;
  if (parts[0] === "scenes") {
    if (name.startsWith("content-")) return "content";
    if (name.startsWith("examples-")) return "examples";
    return "scene";
  }
  if (parts[0] === "styles") return "styles";
  if (parts[0] === "guides") return "guide";
  if (parts[0] === "categories.json") return "category";
  if (parts[0] === "hubs") return "hub";
  if (parts[0] === "tools") return "tool";
  return undefined;
}
