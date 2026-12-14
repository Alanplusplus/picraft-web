import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { Collage } from "@/components/collage";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { SiteImage } from "@/components/site-image";
import { SplitGrid } from "@/components/split-grid";
import { cdn } from "@/lib/cdn";
import { isGuideIndexable } from "@/lib/guides";
import { localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedGuide, getLocalizedTool, isLocalizedGuideIndexable } from "@/lib/localized";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTools, isToolIndexable, toolPath, TOOL_GROUPS, type ToolFile, type ToolGroup } from "@/lib/tools";
import { getTr } from "@/lib/tm";
import type { CombineSample, FileSample, SplitSample } from "@/lib/types";

import { RichText } from "@/components/rich-text";

const TITLE = msg("Free Image Tools: Convert, Crop, Resize, Remove Background");
const DESCRIPTION = msg(
  "Free PiCraft tools: convert image formats, crop, resize, pick colors, add effects, work out print sizes, remove a background. No sign-up.",
);

/** The headings of the sections, in the order of `TOOL_GROUPS`. */
const GROUP_TITLES: Record<ToolGroup, string> = {
  ai: msg("Fix a picture with AI"),
  edit: msg("Crop, resize and flip"),
  convert: msg("Convert image formats"),
  calculate: msg("Sizes and print calculators"),
  effects: msg("Colors and effects"),
  layout: msg("Combine and split"),
};

const THUMB_SIZES = "(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw";

export function toolsIndexMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  const indexable = getTools().some(isToolIndexable);
  return pageMetadata({
    absoluteTitle: tr(TITLE),
    description: tr(DESCRIPTION),
    path: "/tools",
    locale,
    noindex: !indexable,
  });
}

function indexableTools(locale: Locale): ToolFile[] {
  return getTools()
    .filter(isToolIndexable)
    .map((tool) => getLocalizedTool(tool.slug, locale) ?? tool);
}

/** What a calculator looks like on its card: drawn, so it has no words to translate. */
function Glyph({ engine, className }: { engine: string; className: string }) {
  return (
    <span className={`${className} flex items-center justify-center bg-ink-50 text-brand-700`}>
      <svg width="96" height="72" viewBox="0 0 96 72" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {engine === "pixels" && (
          <>
            <rect x="12" y="10" width="72" height="52" rx="3" />
            <path d="M12 24h12M12 38h8M12 52h12M36 62v-9M54 62v-6M72 62v-9" />
            <path d="M34 22h40v24H34z" strokeDasharray="4 4" />
          </>
        )}
        {engine === "ratio" && (
          <>
            <rect x="10" y="14" width="76" height="44" rx="3" />
            <path d="m10 58 76-44" strokeDasharray="4 4" />
          </>
        )}
        {engine === "kdp" && (
          <>
            <rect x="8" y="10" width="34" height="52" rx="2" />
            <rect x="42" y="10" width="12" height="52" />
            <rect x="54" y="10" width="34" height="52" rx="2" />
            <path d="M48 22v28" />
          </>
        )}
        {!["pixels", "ratio", "kdp"].includes(engine) && <rect x="14" y="12" width="68" height="48" rx="3" />}
      </svg>
    </span>
  );
}

/** A picture of what the tool does, so a card says it without words: the result, with the original in its left half. */
function Thumb({ tool }: { tool: ToolFile }) {
  const frame = "relative block aspect-[4/3] overflow-hidden rounded-lg border border-ink-200";
  if (tool.kind === "picture") {
    // A tool that reads text: a picture of text on the left, and on the right the lines of a summary (drawn, so the card
    // has no words of its own to translate).
    const reading = tool.readings?.[0];
    if (reading) {
      return (
        <span className={`${frame} bg-white`}>
          <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden border-r border-ink-200 bg-ink-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cdn(reading.thumb)}
              alt=""
              width={360}
              height={Math.round((360 * reading.height) / reading.width)}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.03]"
            />
          </span>
          <span className="absolute inset-y-0 right-0 flex w-1/2 flex-col justify-center gap-2.5 px-5" aria-hidden>
            <span className="h-2.5 w-2/5 rounded-full bg-brand-500" />
            <span className="h-2 w-full rounded-full bg-ink-200" />
            <span className="h-2 w-11/12 rounded-full bg-ink-200" />
            <span className="h-2 w-4/5 rounded-full bg-ink-200" />
            <span className="h-2 w-3/5 rounded-full bg-ink-200" />
          </span>
        </span>
      );
    }
    const sample = tool.samples?.[0];
    if (!sample) return null;
    return (
      <span className={`${frame} ${sample.transparent ? "checkerboard" : "bg-ink-100"}`}>
        <SiteImage src={sample.after} alt="" fill sizes={THUMB_SIZES} className="object-cover transition duration-200 group-hover:scale-[1.03]" />
        <span className="absolute inset-0" style={{ clipPath: "inset(0 50% 0 0)" }}>
          <SiteImage src={sample.before} alt="" fill sizes={THUMB_SIZES} className="object-cover transition duration-200 group-hover:scale-[1.03]" />
        </span>
        <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_4px_rgba(0,0,0,0.4)]" aria-hidden />
      </span>
    );
  }
  if (tool.kind === "browser") {
    if (tool.engine === "splitter") {
      const sample = (tool.samples as SplitSample[] | undefined)?.[0];
      return sample ? (
        <span className={`${frame} bg-white`}>
          <SplitGrid sample={sample} decorative />
        </span>
      ) : null;
    }
    if (tool.engine === "combine") {
      const samples = tool.samples as CombineSample[] | undefined;
      const sample = samples?.[1] ?? samples?.[0];
      return sample ? (
        <span className={`${frame} bg-white`}>
          <Collage sample={sample} decorative />
        </span>
      ) : null;
    }
    // The other in-browser tools: a small picture the tool is shown with, or a drawing of what it works out.
    const file = (tool.samples as FileSample[] | undefined)?.[0];
    if (!file) return <Glyph engine={tool.engine} className={frame} />;
    return (
      <span className={`${frame} bg-ink-100`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/tool-samples/${file.file}`}
          alt=""
          width={file.width}
          height={file.height}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
        />
      </span>
    );
  }
  const sample = tool.samples?.[0];
  if (!sample) return null;
  return (
    <span className={`${frame} bg-ink-100`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/tool-samples/${sample.file}`}
        alt=""
        width={sample.width}
        height={sample.height}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-contain p-2 transition duration-200 group-hover:scale-[1.03]"
      />
    </span>
  );
}

function ToolCard({ tool, locale }: { tool: ToolFile; locale: Locale }) {
  const tr = getTr(locale);
  return (
    <Link href={toolPath(tool)} className="group card-link flex h-full flex-col p-3">
      <Thumb tool={tool} />
      <span className="px-2 pb-2 pt-3">
        <span className="block text-xs font-medium text-ink-500">
          {tool.kind === "picture" ? tr("Uploads one picture") : tr("Runs in your browser")}
        </span>
        <h3 className="mt-1 font-semibold text-ink-950 group-hover:text-brand-700">{tool.h1}</h3>
        <span className="mt-1 block text-sm leading-snug text-ink-500">{tool.blurb}</span>
      </span>
    </Link>
  );
}

export function ToolsIndexView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const tools = indexableTools(locale);
  const guideSlugs = [
    ...new Set(tools.flatMap((tool) => (tool.kind === "checker" ? tool.presets.map((preset) => preset.guide) : []))),
  ];
  const guides = guideSlugs
    .flatMap((slug) => {
      const guide = getLocalizedGuide("size", slug, locale);
      if (!guide) return [];
      const ok = locale === "en" ? isGuideIndexable(guide) : isLocalizedGuideIndexable(guide, locale);
      return ok ? [guide] : [];
    })
    .slice(0, 6);

  const crumbs = [
    { name: tr("Home"), path: localizePath("/", locale) },
    { name: tr("Free tools"), path: localizePath("/tools", locale) },
  ];
  const toolsPath = localizePath("/tools", locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          collectionLd({
            name: tr("PiCraft free tools"),
            description: tr(DESCRIPTION),
            path: toolsPath,
            items: tools.map((tool) => ({
              name: tool.h1,
              path: localizePath(toolPath(tool), locale),
            })),
          }),
        ]}
      />
      <Breadcrumb crumbs={crumbs} locale={locale} />
      <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">
        {tr("Free tools for images and design files")}
      </h1>
      <p className="mt-2 max-w-3xl text-base leading-relaxed text-ink-700">
        {tr(
          "Convert, crop, resize and recolor pictures, work out print sizes, or cut out a background and clean up a photo with AI. No sign-up, no credits.",
        )}
      </p>

      <section className="mt-6">
        <h2 className="sr-only">{tr("All free tools")}</h2>
        {TOOL_GROUPS.map((group, index) => {
          const inGroup = tools.filter((tool) => tool.group === group);
          if (inGroup.length === 0) return null;
          return (
            <div key={group} className={index === 0 ? "" : "mt-10"}>
              <h3 className="text-lg font-bold text-ink-950">{tr(GROUP_TITLES[group])}</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {inGroup.map((tool) => (
                  <ToolCard key={tool.slug} tool={tool} locale={locale} />
                ))}
              </div>
            </div>
          );
        })}
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-ink-500">
          <RichText
            text={tr(
              "Edits that use AI run on our servers: we delete your picture as soon as it is processed, and each visitor gets a few uses a day (more with credits or a plan, see [pricing](/pricing)). Everything else, such as converting, cropping, resizing, effects, calculators, combining, splitting and size checks, runs in your browser: nothing is uploaded and there is no limit. Every size figure comes from the [PiCraft size guides](/sizes).",
            )}
          />
        </p>
      </section>

      {guides.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">{tr("Size guides behind the checker")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((guide) => (
              <GuideCard key={guide.slug} guide={guide} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}