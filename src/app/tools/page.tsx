import Link from "next/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { Collage } from "@/components/collage";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { SiteImage } from "@/components/site-image";
import { getGuide, isGuideIndexable } from "@/lib/guides";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTools, isToolIndexable, toolPath, type ToolFile } from "@/lib/tools";

const TITLE = "Free Image Tools: Remove Background, Upscale, Check Size";
const DESCRIPTION =
  "Free PiCraft tools: remove a background, enlarge or enhance a photo, combine images, check sizes. No sign-up.";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Free tools", path: "/tools" },
];

export function generateMetadata() {
  const indexable = getTools().some(isToolIndexable);
  return pageMetadata({ absoluteTitle: TITLE, description: DESCRIPTION, path: "/tools", noindex: !indexable });
}

const THUMB_SIZES = "(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw";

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

function ToolCard({ tool }: { tool: ToolFile }) {
  return (
    <Link href={toolPath(tool)} className="group card-link flex h-full flex-col p-3">
      <Thumb tool={tool} />
      <span className="px-2 pb-2 pt-3">
        <span className="block text-xs font-medium text-ink-500">{tool.kind === "picture" ? "Uploads one picture" : "Runs in your browser"}</span>
        <h3 className="mt-1 font-semibold text-ink-950 group-hover:text-brand-700">{tool.h1}</h3>
        <span className="mt-1 block text-sm leading-snug text-ink-500">{tool.blurb}</span>
      </span>
    </Link>
  );
}

export default function ToolsPage() {
  const tools = getTools().filter(isToolIndexable);
  const guideSlugs = [
    ...new Set(tools.flatMap((tool) => (tool.kind === "checker" ? tool.presets.map((preset) => preset.guide) : []))),
  ];
  const guides = guideSlugs
    .flatMap((slug) => {
      const guide = getGuide("size", slug);
      return guide && isGuideIndexable(guide) ? [guide] : [];
    })
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(CRUMBS),
          collectionLd({
            name: "PiCraft free tools",
            description: DESCRIPTION,
            path: "/tools",
            items: tools.map((tool) => ({ name: tool.h1, path: toolPath(tool) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={CRUMBS} />
      <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">Free tools for images and design files</h1>
      <p className="mt-2 max-w-3xl text-base leading-relaxed text-ink-700">
        Cut out a background, enlarge or clean up a photo, combine pictures, check a file&apos;s size. No sign-up, no credits.
      </p>

      <section className="mt-6">
        <h2 className="sr-only">All free tools</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-500">
          Edits that use AI run on our servers: we delete your picture as soon as it is processed, and each visitor gets a few uses a
          day (more with credits or a plan, see{" "}
          <Link href="/pricing" className="font-medium text-brand-700 underline underline-offset-2">
            pricing
          </Link>
          ). Combining and size checks run in your browser: nothing is uploaded and there is no limit. Every size figure comes from the{" "}
          <Link href="/sizes" className="font-medium text-brand-700 underline underline-offset-2">
            PiCraft size guides
          </Link>
          .
        </p>
      </section>

      {guides.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">Size guides behind the checker</h2>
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
