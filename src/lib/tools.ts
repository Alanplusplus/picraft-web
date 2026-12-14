import "server-only";

import fs from "node:fs";
import path from "node:path";

import { isBrowserEngine, type BrowserConfig, type BrowserEngine } from "./browser-tools";
import { EDITS, type EditOp } from "./edits";
import { getGuide, type GuideSection } from "./guides";
import { stripInline } from "./inline";
import { getScene } from "./scenes";
import type { SizePreset } from "./size-presets";
import type { CheckerSample, ClientSample, CombineSample, FileSample, ReadingSample, SplitSample } from "./types";

/**
 * A free tool. Its page text lives as JSON under `src/data/tools/<slug>.json`; the file name is the slug and the page
 * is `/tools/<slug>`. There are three kinds:
 *  - "checker": runs in the browser and never uploads the file (the image size checker); it carries size presets
 *  - "picture": the visitor uploads a picture, the server enhances it, cuts the subject out or reads its text, and no
 *    credits are spent; each use counts against the daily allowance (backend/app/services/tool_quota.py). `ops` are the
 *    edits it offers.
 *  - "browser": a tool that does its work on the visitor's device (combine images, image splitter): no
 *    upload, no credits, no daily limit. `engine` names the component that runs it (lib/browser-tools.ts).
 */
/** The sections of the `/tools` page, in the order they are shown. */
export const TOOL_GROUPS = ["ai", "edit", "convert", "calculate", "effects", "layout"] as const;
export type ToolGroup = (typeof TOOL_GROUPS)[number];

/** A line under a tool: what to do when the free tool is not enough, and the maker that does it. */
export interface NextStep {
  /** The slug of a maker. */
  maker: string;
  text: string;
}

interface ToolBase {
  slug: string;
  title: string;
  h1: string;
  description: string;
  summary: string;
  /** What it does in a few words, for the small links to the tool on the home page and in articles. */
  blurb: string;
  published: string;
  updated: string;
  /** Where the tool comes in lists (lowest first); tools without one follow, by name. */
  order?: number;
  /** The section of the `/tools` page it is listed under. */
  group: ToolGroup;
  /** Shown on the home page (the strip and the hero links). When no tool has it, every tool is shown. */
  home?: boolean;
  /** One line under the tool that sends the visitor on to the maker that makes the finished design. */
  nextStep?: NextStep;
  /** Makers shown as cards under the tool. */
  featuredMakers: string[];
  sections: GuideSection[];
  faq: { q: string; a: string }[];
}

/**
 * Examples a visitor can try on a tool page without uploading anything (the tool counterpart of a maker's examples):
 *  - a picture tool's example is a finished before / after pair, made once with the live tool and shown as it is;
 *  - the in-browser tools run for real on small sample files kept under `public/tool-samples/` (a canvas can only read
 *    pictures from the site's own address).
 */
export interface PictureSample {
  id: string;
  /** A word or two on the tile: what kind of picture it is. */
  label: string;
  /** The edit that made the result; it is chosen in the tool when the example is shown. */
  op: EditOp;
  /** Logical `/examples/…` paths on the image CDN. */
  before: string;
  beforeAlt: string;
  after: string;
  afterAlt: string;
  /** Pixels of `after`; the frame keeps this shape. */
  width: number;
  height: number;
  /** The result has see-through parts (a cut-out). */
  transparent?: boolean;
}

export interface CheckerTool extends ToolBase {
  kind: "checker";
  presets: SizePreset[];
  samples?: CheckerSample[];
}

export interface PictureTool extends ToolBase {
  kind: "picture";
  /** What the visitor can pick; the first one is chosen at the start. */
  ops: EditOp[];
  /** One sentence for the upload box: what to drop in. */
  prompt: string;
  /** Other picture tools worth a link under this one (slugs). */
  related: string[];
  samples?: PictureSample[];
  /** The examples of a tool that reads text instead of making a picture (op "summarize"). */
  readings?: ReadingSample[];
}

export interface BrowserTool extends ToolBase {
  kind: "browser";
  /** Which in-browser tool the page shows. */
  engine: BrowserEngine;
  /** One sentence for the drop box: what to drop in. */
  prompt: string;
  /** Other tools worth a link under this one (slugs of any kind). */
  related: string[];
  /** What the page sets its engine up for (convert: the formats it takes and gives). */
  config?: BrowserConfig;
  /** The examples; their shape is the one the `engine` reads (combine: `CombineSample`, splitter: `SplitSample`, the others: `FileSample`). */
  samples?: CombineSample[] | SplitSample[] | FileSample[];
}

export type ToolFile = CheckerTool | PictureTool | BrowserTool;

export const TOOLS_BASE = "/tools";

const cache: { tools?: ToolFile[] } = {};

export function getTools(): ToolFile[] {
  if (cache.tools) return cache.tools;
  const dir = path.join(process.cwd(), "src", "data", "tools");
  cache.tools = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => {
          const data = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as Omit<ToolFile, "slug" | "kind"> & {
            kind?: ToolFile["kind"];
          };
          return { ...data, kind: data.kind ?? "checker", slug: name.replace(/\.json$/, "") } as ToolFile;
        })
        .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.h1.localeCompare(b.h1))
    : [];
  return cache.tools;
}

export function getTool(slug: string): ToolFile | undefined {
  return getTools().find((tool) => tool.slug === slug);
}

export function getCheckerTool(slug: string): CheckerTool | undefined {
  const tool = getTool(slug);
  return tool?.kind === "checker" ? tool : undefined;
}

export function getPictureTools(): PictureTool[] {
  return getTools().filter((tool): tool is PictureTool => tool.kind === "picture");
}

export function getPictureTool(slug: string): PictureTool | undefined {
  return getPictureTools().find((tool) => tool.slug === slug);
}

export function getBrowserTools(): BrowserTool[] {
  return getTools().filter((tool): tool is BrowserTool => tool.kind === "browser");
}

/** The tools that share the dynamic page `/tools/[slug]`: the ones that take a picture, on our servers or in the browser. */
export function getToolPage(slug: string): PictureTool | BrowserTool | undefined {
  const tool = getTool(slug);
  return tool && (tool.kind === "picture" || tool.kind === "browser") ? tool : undefined;
}

export function getToolPages(): (PictureTool | BrowserTool)[] {
  return getTools().filter((tool): tool is PictureTool | BrowserTool => tool.kind === "picture" || tool.kind === "browser");
}

export function toolPath(tool: Pick<ToolFile, "slug">): string {
  return `${TOOLS_BASE}/${tool.slug}`;
}

/** A tool page stays out of the index (noindex and absent from the sitemap) until it clears these bars. */
export const MIN_TOOL_WORDS = 450;
export const MIN_TOOL_FAQ = 4;
export const MIN_TOOL_PRESETS = 6;

/** Plain text of the tool page, for the word count and for the links to be validated. */
export function toolText(tool: ToolFile): string {
  const parts: string[] = [tool.summary];
  for (const section of tool.sections) {
    parts.push(section.heading, ...(section.paragraphs ?? []), ...(section.items ?? []), ...(section.after ?? []));
  }
  for (const item of tool.faq) parts.push(item.q, item.a);
  return stripInline(parts.join(" "));
}

export function toolWordCount(tool: ToolFile): number {
  return toolText(tool).split(/\s+/).filter(Boolean).length;
}

export function toolIssues(tool: ToolFile): string[] {
  const issues: string[] = [];
  const words = toolWordCount(tool);
  if (words < MIN_TOOL_WORDS) issues.push(`needs ${MIN_TOOL_WORDS} words (has ${words})`);
  if (tool.faq.length < MIN_TOOL_FAQ) issues.push(`needs ${MIN_TOOL_FAQ} FAQ entries (has ${tool.faq.length})`);
  if (tool.kind === "checker") {
    if (tool.presets.length < MIN_TOOL_PRESETS) issues.push(`needs ${MIN_TOOL_PRESETS} presets (has ${tool.presets.length})`);
    for (const sample of tool.samples ?? []) {
      if (!tool.presets.some((preset) => preset.id === sample.preset)) issues.push(`example "${sample.id}" points at unknown preset "${sample.preset}"`);
    }
    for (const preset of tool.presets) {
      if (!getGuide("size", preset.guide)) issues.push(`preset "${preset.id}" points at unknown guide "${preset.guide}"`);
      if (!getScene(preset.maker)) issues.push(`preset "${preset.id}" points at unknown maker "${preset.maker}"`);
    }
  } else if (tool.kind === "browser") {
    if (!isBrowserEngine(tool.engine)) issues.push(`unknown engine "${tool.engine}"`);
    for (const slug of tool.related) {
      if (slug === tool.slug || !getToolPage(slug)) issues.push(`related tool "${slug}" is not another tool page`);
    }
  } else {
    if (tool.ops.length === 0) issues.push("offers no edit");
    for (const op of tool.ops) {
      if (!(op in EDITS)) issues.push(`unknown edit "${op}"`);
    }
    for (const sample of tool.samples ?? []) {
      if (!tool.ops.includes(sample.op)) issues.push(`example "${sample.id}" uses "${sample.op}", which the tool does not offer`);
    }
    if (tool.readings?.length && !tool.ops.includes("summarize")) issues.push("has text examples but does not offer \"summarize\"");
    for (const slug of tool.related) {
      if (slug === tool.slug || !getToolPage(slug)) issues.push(`related tool "${slug}" is not another tool page`);
    }
  }
  for (const slug of tool.featuredMakers) {
    if (!getScene(slug)) issues.push(`unknown featured maker "${slug}"`);
  }
  if (!(TOOL_GROUPS as readonly string[]).includes(tool.group)) issues.push(`unknown group "${tool.group}"`);
  if (tool.nextStep && !getScene(tool.nextStep.maker)) issues.push(`next step points at unknown maker "${tool.nextStep.maker}"`);
  return issues;
}

export function isToolIndexable(tool: ToolFile): boolean {
  return toolIssues(tool).length === 0;
}

/** Prints which tools are held back and why. Called once while building. */
export function logToolIndexability(): void {
  for (const tool of getTools()) {
    const issues = toolIssues(tool);
    if (issues.length > 0) console.info(`[seo] ${toolPath(tool)} is noindex: ${issues.join("; ")}`);
  }
}

/** Official pages behind the presets, grouped by the size guide that cites them. */
export function toolSources(tool: CheckerTool): { guideSlug: string; guideTitle: string; sources: { label: string; url: string }[] }[] {
  const seen = new Set<string>();
  const groups: { guideSlug: string; guideTitle: string; sources: { label: string; url: string }[] }[] = [];
  for (const preset of tool.presets) {
    if (seen.has(preset.guide)) continue;
    seen.add(preset.guide);
    const guide = getGuide("size", preset.guide);
    if (guide?.sources?.length) groups.push({ guideSlug: guide.slug, guideTitle: guide.h1, sources: guide.sources });
  }
  return groups;
}

/** What a picture tool's tiles and example view need: the pair of pictures, in the shape the makers' examples use too. */
export function pictureClientSamples(tool: PictureTool): ClientSample[] {
  return (tool.samples ?? []).map((sample) => ({
    id: sample.id,
    label: sample.label,
    values: { op: sample.op },
    result: { url: sample.after, alt: sample.afterAlt, width: sample.width, height: sample.height },
    photo: { url: sample.before, alt: sample.beforeAlt },
    ...(sample.transparent ? { transparent: true } : {}),
  }));
}
