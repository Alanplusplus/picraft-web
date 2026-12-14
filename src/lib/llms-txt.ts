import hub from "@/data/hubs/ai-photoshoot.json";
import { getGuides, guidePath, isGuideIndexable, type GuideSection } from "@/lib/guides";
import { CREDIT_PACKS, formatPrice, SUBSCRIPTION_PLANS, planPriceLabel, TOOL_ALLOWANCE } from "@/lib/pricing";
import { localizePath } from "@/lib/i18n";
import {
  getLocalizedGuides,
  getLocalizedScenes,
  isLocalizedGuideIndexable,
  isLocalizedSceneIndexable,
  OTHER_LOCALES,
} from "@/lib/localized";
import { getScenes, getScenesByCategory, isIndexable } from "@/lib/scenes";
import {
  absoluteUrl,
  CATEGORIES,
  categoryPath,
  FILE_RETENTION_DAYS,
  MIN_AGE,
  MODEL_DISCLOSURE,
  SITE_NAME,
  SUPPORT_EMAIL,
  UPLOAD_RETENTION_DAYS,
} from "@/lib/site";
import { getTools, isToolIndexable, toolPath, type ToolFile } from "@/lib/tools";

/** Keeps a list item on one line. */
const clean = (text: string) => text.replace(/\s+/g, " ").trim();
const link = (name: string, path: string, note?: string) =>
  `- [${clean(name)}](${absoluteUrl(path)})${note ? `: ${clean(note)}` : ""}`;

/** The "Facts" list, shared by llms.txt and llms-full.txt so the two cannot disagree. */
function factLines(makerCosts: number[], tools: ToolFile[]): string[] {
  const inBrowser = tools.filter((tool) => tool.kind !== "picture").map((tool) => tool.h1);
  return [
    "## Facts",
    "",
    `- Start: every visitor gets free credits and needs no account. More credits are bought on ${absoluteUrl("/pricing")}. Designs from the makers made before anything is bought carry a picraft.ai watermark, which is removed once a credit pack or subscription has been bought; the free tools add none.`,
    `- Price: ${CREDIT_PACKS.map((pack) => `${pack.name} ${pack.credits} credits for ${formatPrice(pack.priceCents)} (one payment, never expire)`).join("; ")}. Subscriptions: ${SUBSCRIPTION_PLANS.map((plan) => `${plan.name} ${plan.credits} credits, ${planPriceLabel(plan)}`).join("; ")}.`,
    `- Credits: one design from a maker costs ${makerCosts.join(" or ")} ${makerCosts.at(-1) === 1 ? "credit" : "credits"}. The tools under a finished picture (Enhance, Remove background) cost no credits, and the same two work on any picture you upload on the free tool pages: ${TOOL_ALLOWANCE.free} a day are free and ${TOOL_ALLOWANCE.buyer} a day once a credit pack or subscription has been bought. The free editor (crop, rotate, resize, adjust, convert) and the free tools that run in the browser (${inBrowser.join(", ")}) upload nothing, cost no credits and have no limit.`,
    `- A generation that fails is refunded automatically. Prompts are checked by an automated safety check first; a request it stops makes no image and uses no credit.`,
    `- Time: a design usually takes 30 to 90 seconds, and every file of it is ready at the same time.`,
    `- Files: generated files are kept for ${FILE_RETENTION_DAYS} days, uploaded reference photos for ${UPLOAD_RETENTION_DAYS} days, and pictures uploaded to the free picture tools are deleted as soon as they are processed. Users must be ${MIN_AGE} or older.`,
    `- Contact: ${SUPPORT_EMAIL}`,
    "",
  ];
}

/**
 * The text of /llms.txt, in the format of llmstxt.org: a title, a short summary, then lists of the pages worth
 * reading. It is built from the same data as the sitemap and leaves out the pages held back from the index, so it
 * never points at something the site does not want found, and it needs no upkeep when a page is added.
 *
 * Every number in it comes from a file the site already uses (prices, credits, retention), so it cannot
 * disagree with the pages. The only measured figures are the generation times, taken from production runs.
 */
export function buildLlmsTxt(): string {
  const makerCosts = [...new Set(getScenes().map((scene) => scene.cost))].sort((a, b) => a - b);
  const sizeGuides = getGuides("size").filter(isGuideIndexable);
  const posts = getGuides("blog").filter(isGuideIndexable);
  const tools = getTools().filter(isToolIndexable);

  const lines: string[] = [];
  const add = (...parts: string[]) => lines.push(...parts);

  add(
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_NAME} is a website of AI image tools for specific jobs. Its makers turn a photo or a few details into a file with the right size and format for a thumbnail, a listing photo, an invitation or a sticker. It works in the browser with no account.`,
    "",
    `The images are made by ${MODEL_DISCLOSURE}. ${SITE_NAME} is an independent site and is not affiliated with either company.`,
    "",
    ...factLines(makerCosts, tools),
  );

  add("## Makers", "", "Each maker turns a photo or a few details into a file at the exact size and format a place asks for.", "");
  for (const category of CATEGORIES) {
    const scenes = getScenesByCategory(category.id).filter(isIndexable);
    if (!scenes.length) continue;
    add(`### ${category.name}`, "", link(`${category.name}: all makers`, categoryPath(category.id), category.description));
    for (const scene of scenes) add(link(scene.seo.h1, `/create/${scene.slug}`, scene.summary));
    add("");
  }
  add(link(hub.seo.h1, "/ai-photoshoot", hub.definition), "");

  if (sizeGuides.length) {
    add("## Size guides", "", "The exact pixel sizes, file limits and rules of a platform, with sources.", "");
    for (const guide of sizeGuides) add(link(guide.h1, guidePath(guide), guide.summary));
    add("");
  }

  if (tools.length) {
    add("## Free tools", "", "No credits needed. Grouped by what each one does for you.", "");
    const groups: { title: string; note: string; items: ToolFile[] }[] = [
      {
        title: "Edit a picture with AI",
        note: "Upload one picture; it is deleted as soon as it is processed. A few uses a day are free.",
        items: tools.filter((tool) => tool.kind === "picture"),
      },
      {
        title: "Convert, edit and combine pictures in your browser",
        note: "Done on your device: nothing is uploaded and there is no limit. Includes format converters, crop, resize, rotate, color picker, effects, print-size and book-cover calculators.",
        items: tools.filter((tool) => tool.kind === "browser"),
      },
      {
        title: "Check a file",
        note: "Runs in your browser, nothing is uploaded and there is no limit.",
        items: tools.filter((tool) => tool.kind === "checker"),
      },
    ];
    for (const group of groups) {
      if (!group.items.length) continue;
      add(`### ${group.title}`, "", group.note, "");
      for (const tool of group.items) add(link(tool.h1, toolPath(tool), tool.summary));
      add("");
    }
  }

  if (posts.length) {
    add("## Guides", "");
    for (const post of posts) add(link(post.h1, guidePath(post), post.summary));
    add("");
  }

  // The site in other languages: every page has a twin under the prefix of the language. The languages are named in themselves
  // so that a reader of that language finds them; the pages listed are the ones that sell, the rest follows the same addresses.
  const NAMES = { es: "Español (Spanish)", de: "Deutsch (German)", fr: "Français (French)", ja: "日本語 (Japanese)" } as Record<string, string>;
  for (const locale of OTHER_LOCALES) {
    const makers = getLocalizedScenes(locale).filter((scene) => isLocalizedSceneIndexable(scene, locale));
    const guides = getLocalizedGuides("blog", locale).filter((guide) => isLocalizedGuideIndexable(guide, locale));
    if (!makers.length && !guides.length) continue;
    add(`## ${NAMES[locale] ?? locale}`, "");
    add(link(NAMES[locale] ?? locale, localizePath("/", locale), "The whole site, every page of it, in this language."));
    for (const scene of makers) add(link(scene.seo.h1, localizePath(`/create/${scene.slug}`, locale), scene.summary));
    for (const guide of guides) add(link(guide.h1, localizePath(`/blog/${guide.slug}`, locale), guide.summary));
    add("");
  }

  add(
    "## Optional",
    "",
    link("Pricing and credits", "/pricing"),
    link("About", "/about"),
    link("Acceptable use policy", "/aup"),
    link("Terms", "/terms"),
    link("Privacy", "/privacy"),
    link("Sitemap", "/sitemap.xml"),
    link("The full text of the free tools, size guides and guides", "/llms-full.txt"),
    "",
  );

  return lines.join("\n");
}

/** Links inside the page text are written as `[label](/path)`; the full text gives them as complete addresses. */
const absoluteLinks = (text: string) => text.replace(/\]\((\/[^)\s]*)\)/g, (_, path: string) => `](${absoluteUrl(path)})`);

function sectionLines(sections: GuideSection[]): string[] {
  const out: string[] = [];
  for (const section of sections) {
    out.push(`### ${section.heading}`, "");
    for (const paragraph of section.paragraphs ?? []) out.push(absoluteLinks(paragraph), "");
    if (section.items?.length) {
      out.push(...section.items.map((item, index) => `${section.ordered ? `${index + 1}.` : "-"} ${absoluteLinks(clean(item))}`), "");
    }
    if (section.table) {
      const { columns, rows, caption } = section.table;
      if (caption) out.push(`**${caption}**`, "");
      out.push(`| ${columns.join(" | ")} |`, `| ${columns.map(() => "---").join(" | ")} |`, ...rows.map((row) => `| ${row.join(" | ")} |`), "");
    }
    for (const paragraph of section.after ?? []) out.push(absoluteLinks(paragraph), "");
  }
  return out;
}

function faqLines(faq: { q: string; a: string }[] | undefined): string[] {
  if (!faq?.length) return [];
  return ["### Questions and answers", "", ...faq.flatMap((item) => [`**${clean(item.q)}**`, "", absoluteLinks(item.a), ""])];
}

/**
 * The text of /llms-full.txt: the same facts as llms.txt, then the whole text of the free tool pages, the size guides
 * and the guides, and a short entry (summary, steps, questions) for every maker, so a model can answer from one file
 * without crawling. Built from the same data and the same indexability rules as the pages themselves.
 */
export function buildLlmsFullTxt(): string {
  const makerCosts = [...new Set(getScenes().map((scene) => scene.cost))].sort((a, b) => a - b);
  const tools = getTools().filter(isToolIndexable);
  const lines: string[] = [
    `# ${SITE_NAME}: full text`,
    "",
    `> ${SITE_NAME} is a website of AI image tools for specific jobs, with free tools and size guides. The index of pages is ${absoluteUrl("/llms.txt")}.`,
    "",
    ...factLines(makerCosts, tools),
  ];

  lines.push("## Free tools", "");
  for (const tool of tools) {
    lines.push(`## ${tool.h1}`, "", `URL: ${absoluteUrl(toolPath(tool))}`, `Last updated: ${tool.updated}`, "", absoluteLinks(tool.summary), "");
    lines.push(...sectionLines(tool.sections), ...faqLines(tool.faq));
  }

  const guides = [...getGuides("size"), ...getGuides("blog")].filter(isGuideIndexable);
  lines.push("## Size guides and guides", "");
  for (const guide of guides) {
    lines.push(`## ${guide.h1}`, "", `URL: ${absoluteUrl(guidePath(guide))}`, `Last updated: ${guide.updated}`, "", absoluteLinks(guide.summary), "");
    lines.push(...sectionLines(guide.sections), ...faqLines(guide.faq));
    if (guide.sources?.length) lines.push("### Sources", "", ...guide.sources.map((source) => `- [${clean(source.label)}](${source.url})`), "");
  }

  lines.push("## Makers", "");
  for (const scene of getScenes().filter(isIndexable)) {
    lines.push(`## ${scene.seo.h1}`, "", `URL: ${absoluteUrl(`/create/${scene.slug}`)}`, "", clean(scene.summary), "");
    if (scene.steps.length) lines.push("### How it works", "", ...scene.steps.map((step, index) => `${index + 1}. ${clean(step.title)}: ${clean(step.description)}`), "");
    lines.push(...faqLines(scene.faq));
  }

  return lines.join("\n");
}
