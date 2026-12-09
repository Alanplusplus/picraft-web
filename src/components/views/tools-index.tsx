import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { Collage } from "@/components/collage";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { SiteImage } from "@/components/site-image";
import { isGuideIndexable } from "@/lib/guides";
import { localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedGuide, getLocalizedTool, isLocalizedGuideIndexable } from "@/lib/localized";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTools, isToolIndexable, toolPath, type ToolFile } from "@/lib/tools";
import { getTr } from "@/lib/tm";

import { RichText } from "@/components/rich-text";

const TITLE = msg("Free Image Tools: Remove Background, Upscale, Check Size");
const DESCRIPTION = msg(
  "Free PiCraft tools: remove a background, enlarge or enhance a photo, combine images, check sizes. No sign-up.",
);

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

/** A picture of what the tool does, so a card says it without words: the result, with the original in its left half. */
function Thumb({ tool }: { tool: ToolFile }) {
  const frame = "relative block aspect-[4/3] overflow-hidden rounded-lg border border-ink-200";
  if (tool.kind === "picture") {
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
    const sample = tool.samples?.[1] ?? tool.samples?.[0];
    return sample ? (
      <span className={`${frame} bg-white`}>
        <Collage sample={sample} decorative />
      </span>
    ) : null;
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
        {tr("Cut out a background, enlarge or clean up a photo, combine pictures, check a file's size. No sign-up, no credits.")}
      </p>

      <section className="mt-6">
        <h2 className="sr-only">{tr("All free tools")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} locale={locale} />
          ))}
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-500">
          <RichText
            text={tr(
              "Edits that use AI run on our servers: we delete your picture as soon as it is processed, and each visitor gets a few uses a day (more with credits or a plan, see [pricing](/pricing)). Combining and size checks run in your browser: nothing is uploaded and there is no limit. Every size figure comes from the [PiCraft size guides](/sizes).",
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