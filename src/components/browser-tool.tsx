"use client";

import dynamic from "next/dynamic";

import { useTr } from "@/components/locale-provider";
import type { BrowserConfig, BrowserEngine } from "@/lib/browser-tools";
import type { CombineSample, FileSample, SplitSample } from "@/lib/types";

function Loading() {
  const tr = useTr();
  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-6 text-sm text-ink-500">
      {tr("Loading the tool…")}
    </section>
  );
}

// Each tool is its own chunk, so a page only downloads the code of the tool it shows.
const CombineTool = dynamic(() => import("./combine-tool").then((m) => m.CombineTool), { loading: Loading });
const SplitterTool = dynamic(() => import("./splitter-tool").then((m) => m.SplitterTool), { loading: Loading });
const CropEngine = dynamic(() => import("./edit-tools").then((m) => m.CropEngine), { loading: Loading });
const ResizeEngine = dynamic(() => import("./edit-tools").then((m) => m.ResizeEngine), { loading: Loading });
const FlipEngine = dynamic(() => import("./edit-tools").then((m) => m.FlipEngine), { loading: Loading });
const ConvertEngine = dynamic(() => import("./convert-tool").then((m) => m.ConvertEngine), { loading: Loading });
const ColorsEngine = dynamic(() => import("./effect-tools").then((m) => m.ColorsEngine), { loading: Loading });
const PixelateEngine = dynamic(() => import("./effect-tools").then((m) => m.PixelateEngine), { loading: Loading });
const FilterEngine = dynamic(() => import("./effect-tools").then((m) => m.FilterEngine), { loading: Loading });
const PixelsTool = dynamic(() => import("./calculator-tools").then((m) => m.PixelsTool), { loading: Loading });
const RatioTool = dynamic(() => import("./calculator-tools").then((m) => m.RatioTool), { loading: Loading });
const KdpTool = dynamic(() => import("./calculator-tools").then((m) => m.KdpTool), { loading: Loading });

/** The in-browser tool a `kind: "browser"` page shows. None of them uploads a picture. */
export function BrowserTool({
  slug,
  engine,
  prompt,
  config,
  samples,
}: {
  slug: string;
  engine: BrowserEngine;
  prompt: string;
  /** What the page sets its engine up for. */
  config?: BrowserConfig;
  /** The examples in the tool's data file; their shape is the one the engine reads. */
  samples?: CombineSample[] | SplitSample[] | FileSample[];
}) {
  switch (engine) {
    case "combine":
      return <CombineTool slug={slug} prompt={prompt} samples={samples as CombineSample[] | undefined} />;
    case "splitter":
      return <SplitterTool slug={slug} prompt={prompt} samples={samples as SplitSample[] | undefined} />;
    case "crop":
      return <CropEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} />;
    case "resize":
      return <ResizeEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} />;
    case "flip":
      return <FlipEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} />;
    case "convert":
      return <ConvertEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} config={config} />;
    case "colors":
      return <ColorsEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} />;
    case "pixelate":
      return <PixelateEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} />;
    case "filter":
      return <FilterEngine slug={slug} prompt={prompt} samples={samples as FileSample[] | undefined} config={config} />;
    case "pixels":
      return <PixelsTool slug={slug} />;
    case "ratio":
      return <RatioTool slug={slug} />;
    case "kdp":
      return <KdpTool slug={slug} />;
    default:
      return null;
  }
}
