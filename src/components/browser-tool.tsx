"use client";

import dynamic from "next/dynamic";

import { useTr } from "@/components/locale-provider";
import type { BrowserEngine } from "@/lib/browser-tools";
import type { CombineSample, SplitSample } from "@/lib/types";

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

/** The in-browser tool a `kind: "browser"` page shows. None of them uploads a picture. */
export function BrowserTool({
  slug,
  engine,
  prompt,
  samples,
}: {
  slug: string;
  engine: BrowserEngine;
  prompt: string;
  /** The examples in the tool's data file; their shape is the one the engine reads. */
  samples?: CombineSample[] | SplitSample[];
}) {
  switch (engine) {
    case "combine":
      return <CombineTool slug={slug} prompt={prompt} samples={samples as CombineSample[] | undefined} />;
    case "splitter":
      return <SplitterTool slug={slug} prompt={prompt} samples={samples as SplitSample[] | undefined} />;
  }
}
