import "server-only";

import fs from "node:fs";
import path from "node:path";

import { stripInline } from "./inline";
import {
  getExamplesForStyle,
  getScene,
  getScenes,
  isIndexable,
  type ContentItem,
  type Example,
  type Scene,
} from "./scenes";

/**
 * Landing pages for one style or theme of a maker, for example `/create/birthday-invitation-maker/unicorn`.
 * Content lives in `src/data/styles/<maker-slug>.json`. A page needs its own text and its own examples;
 * pages that fall short stay out of the index and out of the sitemap, like thin maker pages do.
 */
export interface StyleEntry {
  /** Value of the select option this page is about, for example "art_deco". */
  value: string;
  /** URL segment, for example "art-deco". */
  slug: string;
  /** What the page calls the look, when the form's option label does not read well in a sentence ("Translate to Spanish"). */
  label?: string;
  seo: { title: string; description: string; h1: string };
  /**
   * Optional. The one line under the page title. When it is left out, the first sentence of `seo.description`
   * is used (see `styleSummary`), so a look page never shows the maker's own line.
   */
  summary?: string;
  /** Two short paragraphs that say what the style looks like and who it suits. */
  intro: string[];
  bestFor: ContentItem[];
  /** Colors, type and layout choices of the style, and what to put in the form. */
  designNotes: ContentItem[];
  /** Sample entries for the form fields, so a visitor can start without thinking. */
  tryThese: string[];
  /**
   * Optional. A prompt a visitor can paste into a chat image tool together with their photo to try the look
   * without PiCraft, plus short notes on what to change and what usually goes wrong. It answers the
   * "<look> prompt for ChatGPT / Gemini" searches and hands the visitor back to the form above.
   * `prompt` is plain text, so it is shown as is; `notes` support `[label](/path)` links.
   */
  promptTry?: { prompt: string; notes: string[] };
  faq: { q: string; a: string }[];
}

export interface StyleFile {
  /** Slug of the maker this file belongs to. */
  scene: string;
  /** Key of the select field the styles belong to. */
  field: string;
  /** What the option is called on the page: "style" or "theme", "translation" for languages, "option" when none fits. */
  noun: "style" | "theme" | "genre" | "option" | "translation";
  /** Heading for the list of styles on the maker page, for example "Birthday invitation themes". */
  collection: string;
  updated: string;
  styles: StyleEntry[];
}

export const MIN_STYLE_EXAMPLES = 2;
export const MIN_STYLE_WORDS = 380;

const DIR = path.join(process.cwd(), "src", "data", "styles");
let cache: StyleFile[] | null = null;

export function getStyleFiles(): StyleFile[] {
  if (!cache) {
    cache = fs.existsSync(DIR)
      ? fs
          .readdirSync(DIR)
          .filter((name) => name.endsWith(".json"))
          .map((name) => JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")) as StyleFile)
          .filter((file) => getScenes().some((scene) => scene.slug === file.scene))
      : [];
  }
  return cache;
}

export function getStyleFile(sceneSlug: string): StyleFile | undefined {
  return getStyleFiles().find((file) => file.scene === sceneSlug);
}

export function getStyle(sceneSlug: string, slug: string): { file: StyleFile; style: StyleEntry } | undefined {
  const file = getStyleFile(sceneSlug);
  const style = file?.styles.find((entry) => entry.slug === slug);
  return file && style ? { file, style } : undefined;
}

export function stylePath(sceneSlug: string, style: StyleEntry): string {
  return `/create/${sceneSlug}/${style.slug}`;
}

/** The label the form shows for this option, for example "Unicorn & rainbow". */
export function styleLabel(scene: Scene, file: StyleFile, style: StyleEntry): string {
  const field = scene.fields.find((f) => f.key === file.field);
  return style.label ?? field?.options?.find((option) => option.value === style.value)?.label ?? style.slug;
}

/**
 * The line under the title of a style page. It must describe this look, not the whole maker: the maker's
 * `summary` is the same for every look ("Turn one photo into an 80s snapshot, a claymation scene and ...").
 * Falls back to the first sentence of the meta description, which already says what this look makes.
 */
export function styleSummary(style: StyleEntry): string {
  if (style.summary) return style.summary;
  const description = style.seo.description.trim();
  return description.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? description;
}

export function styleExamples(sceneSlug: string, style: StyleEntry): Example[] {
  return getExamplesForStyle(sceneSlug, style.value);
}

export function styleWordCount(style: StyleEntry): number {
  const text = [
    style.intro,
    style.bestFor.flatMap((item) => [item.title, item.description]),
    style.designNotes.flatMap((item) => [item.title, item.description]),
    style.tryThese,
    style.promptTry ? [style.promptTry.prompt, style.promptTry.notes] : [],
    style.faq.flatMap((item) => [item.q, item.a]),
  ]
    .flat(2)
    .join(" ");
  return stripInline(text).split(/\s+/).filter(Boolean).length;
}

export function styleIssues(file: StyleFile, style: StyleEntry): string[] {
  const scene = getScene(file.scene);
  if (!scene) return [`unknown maker "${file.scene}"`];
  return styleIssuesFor(scene, isIndexable(scene), file, style, styleExamples(file.scene, style));
}

/** The same check on the maker, text and examples given, so a translated style page is judged by its own. */
export function styleIssuesFor(scene: Scene, sceneIndexable: boolean, file: StyleFile, style: StyleEntry, matching: Example[]): string[] {
  const issues: string[] = [];
  if (!scene.fields.some((f) => f.key === file.field && f.options?.some((o) => o.value === style.value))) {
    issues.push(`the maker has no option "${style.value}" in field "${file.field}"`);
  }
  if (!sceneIndexable) issues.push("the maker page is not indexable");
  const examples = matching.length;
  if (examples < MIN_STYLE_EXAMPLES) issues.push(`needs ${MIN_STYLE_EXAMPLES} approved examples (has ${examples})`);
  const words = styleWordCount(style);
  if (words < MIN_STYLE_WORDS) issues.push(`needs ${MIN_STYLE_WORDS} words of style text (has ${words})`);
  if (style.faq.length < 3) issues.push(`needs 3 FAQ entries (has ${style.faq.length})`);
  return issues;
}

export function isStyleIndexable(file: StyleFile, style: StyleEntry): boolean {
  return styleIssues(file, style).length === 0;
}

/** Prints which style pages are held back and why. Called once while building. */
export function logStyleIndexability(): void {
  for (const { file, style } of getStylePages()) {
    const issues = styleIssues(file, style);
    if (issues.length > 0) console.info(`[seo] ${stylePath(file.scene, style)} is noindex: ${issues.join("; ")}`);
  }
}

/**
 * The paths of a maker's indexable style pages, by option value. The generator uses them so a pin
 * saved from a result links to the page of the look that was chosen.
 */
export function getStyleLinks(sceneSlug: string): { field: string; paths: Record<string, string> } | undefined {
  const file = getStyleFile(sceneSlug);
  if (!file) return undefined;
  const paths = Object.fromEntries(
    file.styles.filter((style) => isStyleIndexable(file, style)).map((style) => [style.value, stylePath(file.scene, style)]),
  );
  return { field: file.field, paths };
}

/** All style pages of makers that have a style file. */
export function getStylePages(): { file: StyleFile; style: StyleEntry }[] {
  return getStyleFiles().flatMap((file) => file.styles.map((style) => ({ file, style })));
}
