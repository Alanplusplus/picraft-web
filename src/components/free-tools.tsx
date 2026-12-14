import Link from "@/components/link";

import type { Guide } from "@/lib/guides";
import { DEFAULT_LOCALE, msg, type Locale } from "@/lib/i18n";
import { getLocalizedTool } from "@/lib/localized";
import { getTools, isToolIndexable, toolPath, type ToolFile } from "@/lib/tools";
import { getTr } from "@/lib/tm";

import { TrackedLink } from "./tracked-link";

/**
 * The free tools that can be linked to: the ones whose page is live. Without `slugs` it is the tools the home page
 * shows (the ones marked `home`), so the list of tools can grow without filling the home page.
 */
function liveTools(slugs: string[] | undefined, locale: Locale): ToolFile[] {
  const tools = getTools()
    .filter(isToolIndexable)
    .map((tool) => getLocalizedTool(tool.slug, locale) ?? tool);
  if (slugs) return slugs.flatMap((slug) => tools.filter((tool) => tool.slug === slug));
  const featured = tools.filter((tool) => tool.home);
  return featured.length > 0 ? featured : tools;
}

/** Small links to the picture tools, for the hero: people who have a picture to fix rather than a design to make. */
export function ToolPills({ location, locale = DEFAULT_LOCALE }: { location: string; locale?: Locale }) {
  const tools = liveTools(undefined, locale).filter((tool) => tool.kind !== "checker");
  if (tools.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {tools.map((tool) => (
        <li key={tool.slug}>
          <TrackedLink
            href={toolPath(tool)}
            event="cta_click"
            eventParams={{ location, target: tool.slug }}
            className="inline-block rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-sm font-medium text-ink-900 shadow-sm transition hover:-translate-y-px hover:border-brand-500 hover:text-brand-700"
          >
            {tool.h1}
          </TrackedLink>
        </li>
      ))}
    </ul>
  );
}

/** Columns of the home page's cards on a wide screen, by how many tools there are: six make two even rows of three. */
const COLUMNS: Record<number, string> = {
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-3",
};

/** A row of cards for every free tool, for the home page. */
export function ToolStrip({ location, locale = DEFAULT_LOCALE }: { location: string; locale?: Locale }) {
  const tr = getTr(locale);
  const tools = liveTools(undefined, locale);
  if (tools.length === 0) return null;
  return (
    <section className="mt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
            <Link href="/tools" className="hover:text-brand-700">
              {tr("Free tools for your pictures")}
            </Link>
          </h2>
          <p className="mt-2 text-sm text-ink-500">{tr("Already have a picture? Fix it first. No sign-up, no credits.")}</p>
        </div>
        <Link href="/tools" className="hidden shrink-0 text-sm font-medium text-brand-700 hover:underline sm:block">
          {tr("All free tools →")}
        </Link>
      </div>
      <ul className={`mt-6 grid gap-3 sm:grid-cols-2 ${COLUMNS[tools.length] ?? "lg:grid-cols-4"}`}>
        {tools.map((tool) => (
          <li key={tool.slug}>
            <TrackedLink
              href={toolPath(tool)}
              event="cta_click"
              eventParams={{ location, target: tool.slug }}
              className="group card-link flex h-full flex-col p-4"
            >
              <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{tr("Free")}</span>
              <span className="mt-3 font-semibold text-ink-950 group-hover:text-brand-700">{tool.h1}</span>
              <span className="mt-1 text-sm leading-relaxed text-ink-500">{tool.blurb}</span>
            </TrackedLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PRINT = ["image-size-checker", "photo-enhancer", "remove-background"];
const CUTOUT = ["remove-background", "photo-enhancer", "combine-images"];

/** Which tools suit the pictures a guide's readers work with, by the maker the guide leads to. */
const TOOLS_FOR_SCENE: Record<string, string[]> = {
  "sticker-maker": CUTOUT,
  "amazon-product-photo": ["remove-background", "image-size-checker", "photo-enhancer"],
  "real-estate-listing-photo": ["image-size-checker", "photo-enhancer", "combine-images"],
  "youtube-thumbnail-maker": ["image-size-checker", "photo-enhancer", "combine-images"],
  "photo-trend-maker": ["photo-enhancer", "image-splitter", "combine-images"],
  "translate-text-in-image": ["summarize-text-from-image", "photo-enhancer", "image-size-checker"],
  "edit-text-in-image": ["summarize-text-from-image", "photo-enhancer", "remove-background"],
  "remove-text-from-image": ["photo-enhancer", "remove-background", "summarize-text-from-image"],
  "business-card-maker": PRINT,
  "wedding-invitation-maker": PRINT,
  "birthday-invitation-maker": PRINT,
  "event-flyer-maker": PRINT,
  "restaurant-menu-maker": PRINT,
  "book-cover-maker": PRINT,
};

const TOOLS_FOR_KIND: Record<Guide["kind"], string[]> = {
  size: ["image-size-checker", "photo-enhancer", "remove-background"],
  blog: ["photo-enhancer", "remove-background", "combine-images"],
};

const GUIDE_TOOLS_ARIA = msg("Free tools");

/** Three free tools worth a click while reading an article: a short box that sits between two of its sections. */
export function GuideTools({ guide }: { guide: Guide }) {
  const locale = guide.locale ?? DEFAULT_LOCALE;
  const tr = getTr(locale);
  const tools = liveTools(TOOLS_FOR_SCENE[guide.scene] ?? TOOLS_FOR_KIND[guide.kind], locale);
  if (tools.length === 0) return null;
  return (
    <aside aria-label={tr(GUIDE_TOOLS_ARIA)} className="mt-12 rounded-2xl border border-ink-200 bg-ink-50 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
        {tr("Free tools for your picture · no sign-up")}
      </p>
      <ul className="mt-2 divide-y divide-ink-200">
        {tools.map((tool) => (
          <li key={tool.slug}>
            <TrackedLink
              href={toolPath(tool)}
              event="cta_click"
              eventParams={{ location: "guide_tools", target: tool.slug }}
              className="group flex items-center justify-between gap-4 py-3"
            >
              <span>
                <span className="block font-semibold text-ink-950 group-hover:text-brand-700">{tool.h1}</span>
                <span className="block text-sm text-ink-500">{tool.blurb}</span>
              </span>
              <span aria-hidden className="shrink-0 text-brand-700 transition group-hover:translate-x-0.5">
                →
              </span>
            </TrackedLink>
          </li>
        ))}
      </ul>
    </aside>
  );
}