import "server-only";

import { getCategoryPage, type CategoryPage } from "./categories";
import {
  getGuide,
  getGuides,
  guideIssues,
  GUIDE_BASE,
  isGuideIndexable,
  type Guide,
  type GuideKind,
} from "./guides";
import { DEFAULT_LOCALE, HREFLANG, LOCALES, localizePath, type Locale } from "./i18n";
import {
  getContent,
  getExamples,
  getScene,
  getScenes,
  sceneIssues,
  type Example,
  type Scene,
  type SceneContent,
} from "./scenes";
import { CATEGORIES, type CategoryId } from "./site";
import aiPhotoshoot from "@/data/hubs/ai-photoshoot.json";
import { getStyleFile, styleIssuesFor, type StyleEntry, type StyleFile } from "./styles";
import { localizeData } from "./tm";
import { getTool, getTools, getToolPage, isToolIndexable, toolPath, TOOLS_BASE, type ToolFile } from "./tools";

/**
 * The pages of the site in every language. English is the source: a page in another language shows the same form, prices,
 * pictures and links as the English page, with its words from the translation memory (`lib/tm.ts`). The address of a page is
 * the English one under the language prefix (`localizePath`). A page whose data still has an English text (the pipeline has
 * not run for a new sentence yet) stays out of the index and out of the sitemap until it is translated.
 */
export type OtherLocale = Exclude<Locale, "en">;

/** The legal pages, which exist in English only (see components/views/legal.tsx). */
const LEGAL_PAGES = ["privacy", "terms", "aup"];

export const OTHER_LOCALES: OtherLocale[] = LOCALES.filter((locale): locale is OtherLocale => locale !== DEFAULT_LOCALE);

// ---- Makers ----

const sceneCache = new Map<string, { scene: Scene; gaps: string[] }>();

function localizedScene(base: Scene, locale: Locale): { scene: Scene; gaps: string[] } {
  const key = `${locale}/${base.slug}`;
  let hit = sceneCache.get(key);
  if (!hit) {
    const { data, gaps } = localizeData("scene", base, locale);
    hit = { scene: data, gaps };
    sceneCache.set(key, hit);
  }
  return hit;
}

/** Every maker, with its words in the language. */
export function getLocalizedScenes(locale: Locale): Scene[] {
  return getScenes().map((scene) => localizedScene(scene, locale).scene);
}

export function getLocalizedScene(slug: string, locale: Locale): Scene | undefined {
  const base = getScene(slug);
  return base ? localizedScene(base, locale).scene : undefined;
}

/** The path of a maker's page in a language. */
export function scenePath(slug: string, locale: Locale): string {
  return localizePath(`/create/${slug}`, locale);
}

const contentCache = new Map<string, { content: SceneContent | undefined; gaps: string[] }>();

function localizedContent(slug: string, locale: Locale): { content: SceneContent | undefined; gaps: string[] } {
  const key = `${locale}/${slug}`;
  let hit = contentCache.get(key);
  if (!hit) {
    const base = getContent(slug);
    if (!base) hit = { content: undefined, gaps: [] };
    else {
      const { data, gaps } = localizeData("content", base, locale);
      hit = { content: data, gaps };
    }
    contentCache.set(key, hit);
  }
  return hit;
}

export function getLocalizedContent(slug: string, locale: Locale): SceneContent | undefined {
  return localizedContent(slug, locale).content;
}

const exampleCache = new Map<string, { examples: Example[]; gaps: string[] }>();

function localizedExamples(slug: string, locale: Locale): { examples: Example[]; gaps: string[] } {
  const key = `${locale}/${slug}`;
  let hit = exampleCache.get(key);
  if (!hit) {
    const { data, gaps } = localizeData("examples", { items: getExamples(slug) }, locale);
    hit = { examples: data.items, gaps };
    exampleCache.set(key, hit);
  }
  return hit;
}

export function getLocalizedExamples(slug: string, locale: Locale): Example[] {
  return localizedExamples(slug, locale).examples;
}

/** English texts of a maker's page (form, text under it, example captions) that have no translation yet. */
export function sceneGaps(slug: string, locale: Locale): string[] {
  const base = getScene(slug);
  if (!base || locale === DEFAULT_LOCALE) return [];
  return [...localizedScene(base, locale).gaps, ...localizedContent(slug, locale).gaps, ...localizedExamples(slug, locale).gaps];
}

/**
 * The thin-content gates (words, FAQ, examples) are measured on the English page, which is the source of every translation: a
 * language that does not separate words with spaces (Japanese) or builds long compounds (German) would otherwise fail a
 * word count that has no meaning there. A translated page is held back only while it has untranslated texts.
 */
export function localizedSceneIssues(scene: Scene, locale: Locale): string[] {
  const issues = sceneIssues(getScene(scene.slug) ?? scene, getContent(scene.slug), getExamples(scene.slug));
  const gaps = sceneGaps(scene.slug, locale);
  return gaps.length > 0 ? [...issues, `${gaps.length} texts have no ${locale} translation yet`] : issues;
}

export function isLocalizedSceneIndexable(scene: Scene, locale: Locale): boolean {
  return localizedSceneIssues(scene, locale).length === 0;
}

// ---- Looks of a maker ----

const styleCache = new Map<string, { file: StyleFile | undefined; gaps: string[] }>();

function localizedStyles(slug: string, locale: Locale): { file: StyleFile | undefined; gaps: string[] } {
  const key = `${locale}/${slug}`;
  let hit = styleCache.get(key);
  if (!hit) {
    const base = getStyleFile(slug);
    if (!base) hit = { file: undefined, gaps: [] };
    else {
      const { data, gaps } = localizeData("styles", base, locale);
      hit = { file: data, gaps };
    }
    styleCache.set(key, hit);
  }
  return hit;
}

export function getLocalizedStyleFile(slug: string, locale: Locale): StyleFile | undefined {
  return localizedStyles(slug, locale).file;
}

/** English texts of the look pages of a maker that have no translation yet, by look value. */
export function styleGaps(slug: string, style: StyleEntry, locale: Locale): string[] {
  if (locale === DEFAULT_LOCALE) return [];
  const base = getStyleFile(slug);
  const original = base?.styles.find((entry) => entry.value === style.value);
  if (!base || !original) return [];
  return localizeData("styles", { ...base, styles: [original] }, locale).gaps;
}

export function localizedStyleExamples(slug: string, style: StyleEntry, locale: Locale): Example[] {
  return getLocalizedExamples(slug, locale).filter((example) => example.style === style.value);
}

export function localizedStylePath(slug: string, style: StyleEntry, locale: Locale): string {
  const english = getStyleFile(slug)?.styles.find((entry) => entry.value === style.value);
  return localizePath(`/create/${slug}/${english?.slug ?? style.slug}`, locale);
}

export function localizedStyleIssues(scene: Scene, file: StyleFile, style: StyleEntry, locale: Locale): string[] {
  const englishFile = getStyleFile(scene.slug) ?? file;
  const englishStyle = englishFile.styles.find((entry) => entry.value === style.value) ?? style;
  const issues = styleIssuesFor(
    getScene(scene.slug) ?? scene,
    isLocalizedSceneIndexable(scene, locale),
    englishFile,
    englishStyle,
    getExamples(scene.slug).filter((example) => example.style === style.value),
  );
  const gaps = [...sceneGaps(scene.slug, locale), ...styleGaps(scene.slug, style, locale)];
  return gaps.length > 0 ? [...issues, `${gaps.length} texts have no ${locale} translation yet`] : issues;
}

export function isLocalizedStyleIndexable(scene: Scene, file: StyleFile, style: StyleEntry, locale: Locale): boolean {
  return localizedStyleIssues(scene, file, style, locale).length === 0;
}

/** Every look page of a language, with the maker it belongs to. */
export function getLocalizedStylePages(locale: Locale): { scene: Scene; file: StyleFile; style: StyleEntry }[] {
  return getLocalizedScenes(locale).flatMap((scene) => {
    const file = getLocalizedStyleFile(scene.slug, locale);
    return file ? file.styles.map((style) => ({ scene, file, style })) : [];
  });
}

/** The paths of a maker's indexable look pages in a language, by option value (the generator links a saved pin to one). */
export function getLocalizedStyleLinks(scene: Scene, locale: Locale): { field: string; paths: Record<string, string> } | undefined {
  const file = getLocalizedStyleFile(scene.slug, locale);
  if (!file) return undefined;
  const paths = Object.fromEntries(
    file.styles
      .filter((style) => isLocalizedStyleIndexable(scene, file, style, locale))
      .map((style) => [style.value, localizedStylePath(scene.slug, style, locale)]),
  );
  return { field: file.field, paths };
}

// ---- Guides ----

const guideCache = new Map<string, { guide: Guide; gaps: string[] }>();

function localizedGuide(base: Guide, locale: Locale): { guide: Guide; gaps: string[] } {
  const key = `${locale}/${base.kind}/${base.slug}`;
  let hit = guideCache.get(key);
  if (!hit) {
    if (locale === DEFAULT_LOCALE) hit = { guide: base, gaps: [] };
    else {
      const { data, gaps } = localizeData("guide", base, locale);
      hit = { guide: { ...data, locale }, gaps };
    }
    guideCache.set(key, hit);
  }
  return hit;
}

/** The guides of a kind (blog posts or size guides) in a language. */
export function getLocalizedGuides(kind: GuideKind, locale: Locale): Guide[] {
  return getGuides(kind).map((guide) => localizedGuide(guide, locale).guide);
}

export function getLocalizedGuide(kind: GuideKind, slug: string, locale: Locale): Guide | undefined {
  const base = getGuide(kind, slug);
  return base ? localizedGuide(base, locale).guide : undefined;
}

export function guideGaps(kind: GuideKind, slug: string, locale: Locale): string[] {
  const base = getGuide(kind, slug);
  return base ? localizedGuide(base, locale).gaps : [];
}

/** The English guide a translated guide comes from; the gates are measured on it (see `localizedSceneIssues`). */
function englishGuide(guide: Guide): Guide {
  return getGuide(guide.kind, guide.slug) ?? guide;
}

export function isLocalizedGuideIndexable(guide: Guide, locale: Locale): boolean {
  return guideGaps(guide.kind, guide.slug, locale).length === 0 && isGuideIndexable(englishGuide(guide));
}

export function localizedGuideIssues(guide: Guide, locale: Locale): string[] {
  const gaps = guideGaps(guide.kind, guide.slug, locale);
  const issues = guideIssues(englishGuide(guide));
  return gaps.length > 0 ? [...issues, `${gaps.length} texts have no ${locale} translation yet`] : issues;
}

/** The guides a guide points at with `relatedGuides` that exist and are indexable, in the language of the guide. */
export function getLocalizedRelatedGuides(guide: Guide, locale: Locale): Guide[] {
  const out: Guide[] = [];
  for (const ref of guide.relatedGuides ?? []) {
    const [kindPart, slugPart] = ref.includes(":") ? ref.split(":") : [undefined, ref];
    const kinds: GuideKind[] = kindPart === "size" || kindPart === "blog" ? [kindPart] : [guide.kind, guide.kind === "blog" ? "size" : "blog"];
    for (const kind of kinds) {
      const related = getLocalizedGuide(kind, slugPart, locale);
      if (related && related.slug !== guide.slug && isGuideIndexable(englishGuide(related))) {
        out.push(related);
        break;
      }
    }
  }
  return out;
}

/** The guides that lead to a maker, or mention it, in a language. */
export function getLocalizedGuidesForScene(sceneSlug: string, locale: Locale, kind?: GuideKind): Guide[] {
  const all = [...getLocalizedGuides("size", locale), ...getLocalizedGuides("blog", locale)].filter((guide) => !kind || guide.kind === kind);
  const primary = all.filter((guide) => guide.scene === sceneSlug);
  const mentions = all.filter((guide) => guide.scene !== sceneSlug && guide.relatedScenes?.includes(sceneSlug));
  return [...primary, ...mentions].filter(isGuideIndexable);
}

// ---- Tools, categories, hubs ----

const toolCache = new Map<string, { tool: ToolFile; gaps: string[] }>();

function localizedTool(base: ToolFile, locale: Locale): { tool: ToolFile; gaps: string[] } {
  const key = `${locale}/${base.slug}`;
  let hit = toolCache.get(key);
  if (!hit) {
    const { data, gaps } = localizeData("tool", base, locale);
    hit = { tool: data, gaps };
    toolCache.set(key, hit);
  }
  return hit;
}

export function getLocalizedTool(slug: string, locale: Locale): ToolFile | undefined {
  const base = getTool(slug);
  return base ? localizedTool(base, locale).tool : undefined;
}

export function getLocalizedToolPage(slug: string, locale: Locale): ReturnType<typeof getToolPage> {
  const base = getToolPage(slug);
  return base ? (localizedTool(base, locale).tool as NonNullable<ReturnType<typeof getToolPage>>) : undefined;
}

export function toolGaps(slug: string, locale: Locale): string[] {
  const base = getTool(slug);
  return base ? localizedTool(base, locale).gaps : [];
}

/** A tool page is indexable in a language when the English page is (the gates are measured on it) and every text is translated. */
export function isLocalizedToolIndexable(slug: string, locale: Locale): boolean {
  const base = getTool(slug);
  return Boolean(base && isToolIndexable(base) && (locale === DEFAULT_LOCALE || toolGaps(slug, locale).length === 0));
}

const categoryCache = new Map<string, { page: CategoryPage; gaps: string[] }>();

function localizedCategory(id: CategoryId, locale: Locale): { page: CategoryPage; gaps: string[] } {
  const key = `${locale}/${id}`;
  let hit = categoryCache.get(key);
  if (!hit) {
    const { data, gaps } = localizeData("category", { [id]: getCategoryPage(id) }, locale);
    hit = { page: data[id] as CategoryPage, gaps };
    categoryCache.set(key, hit);
  }
  return hit;
}

export function getLocalizedCategoryPage(id: CategoryId, locale: Locale): CategoryPage {
  return localizedCategory(id, locale).page;
}

export function categoryGaps(id: CategoryId, locale: Locale): string[] {
  return localizedCategory(id, locale).gaps;
}

export type PhotoshootHub = typeof aiPhotoshoot;

/** The AI photoshoot hub page (`data/hubs/ai-photoshoot.json`) in a language. */
export function getLocalizedPhotoshoot(locale: Locale): { hub: PhotoshootHub; gaps: string[] } {
  const { data, gaps } = localizeData("hub", aiPhotoshoot, locale);
  return { hub: data, gaps };
}

// ---- Pages, by address ----

/**
 * Whether the page at an English address is indexable in a language: the same rules as for English, applied to the words
 * of that language, and no English text left on it. Pages without data of their own (home, pricing...) are always indexable.
 */
export function isPageIndexable(englishPath: string, locale: Locale): boolean {
  const segments = englishPath.split("/").filter(Boolean);
  const [first, second, third] = segments;
  if (first === "create" && second && segments.length <= 3) {
    const scene = getLocalizedScene(second, locale);
    if (!scene) return false;
    if (!third) return isLocalizedSceneIndexable(scene, locale);
    const file = getLocalizedStyleFile(second, locale);
    const english = getStyleFile(second)?.styles.find((entry) => entry.slug === third);
    const style = file?.styles.find((entry) => entry.value === english?.value);
    return Boolean(file && style && isLocalizedStyleIndexable(scene, file, style, locale));
  }
  if ((first === "blog" || first === "sizes") && second) {
    const guide = getLocalizedGuide(first === "blog" ? "blog" : "size", second, locale);
    return Boolean(guide && isLocalizedGuideIndexable(guide, locale));
  }
  if (first === TOOLS_BASE.slice(1) && second) {
    return isLocalizedToolIndexable(second, locale);
  }
  if (first === "categories" && second) {
    const category = CATEGORIES.find((entry) => entry.slug === second);
    return Boolean(category && categoryGaps(category.id, locale).length === 0);
  }
  if (first === "ai-photoshoot") return getLocalizedPhotoshoot(locale).gaps.length === 0;
  // The legal texts are shown in English under every prefix, with a notice; they are not pages of that language.
  if (first && LEGAL_PAGES.includes(first)) return locale === DEFAULT_LOCALE;
  return true;
}

/**
 * The `hreflang` links of a page, from its English address: its address in every language it is indexable in, with `x-default`
 * pointing at English. Returns undefined when the page exists in one language only.
 */
export function hreflangFor(englishPath: string): Record<string, string> | undefined {
  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    if (isPageIndexable(englishPath, locale)) languages[HREFLANG[locale]] = localizePath(englishPath, locale);
  }
  if (Object.keys(languages).length < 2) return undefined;
  if (languages[HREFLANG.en]) languages["x-default"] = languages[HREFLANG.en];
  return languages;
}

// ---- Cross-checks used by the build ----

/** Prints which translated pages are held back and why. Called once while building. */
export function logLocalizedIndexability(): void {
  for (const locale of OTHER_LOCALES) {
    for (const scene of getLocalizedScenes(locale)) {
      const issues = localizedSceneIssues(scene, locale);
      if (issues.length > 0) console.info(`[seo] ${scenePath(scene.slug, locale)} is noindex: ${issues.join("; ")}`);
      const file = getLocalizedStyleFile(scene.slug, locale);
      for (const style of file?.styles ?? []) {
        const styleIssues = localizedStyleIssues(scene, file as StyleFile, style, locale);
        if (styleIssues.length > 0) console.info(`[seo] ${localizedStylePath(scene.slug, style, locale)} is noindex: ${styleIssues.join("; ")}`);
      }
    }
    for (const kind of ["blog", "size"] as const) {
      for (const guide of getLocalizedGuides(kind, locale)) {
        const issues = localizedGuideIssues(guide, locale);
        if (issues.length > 0) console.info(`[seo] ${localizePath(`${GUIDE_BASE[kind]}/${guide.slug}`, locale)} is noindex: ${issues.join("; ")}`);
      }
    }
    for (const tool of getTools()) {
      const gaps = toolGaps(tool.slug, locale);
      if (gaps.length > 0) console.info(`[seo] ${localizePath(toolPath(tool), locale)} is noindex: ${gaps.length} texts have no ${locale} translation yet`);
    }
  }
}
