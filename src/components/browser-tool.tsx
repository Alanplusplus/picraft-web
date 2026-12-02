"use client";

import dynamic from "next/dynamic";

import type { BrowserEngine } from "@/lib/browser-tools";

function Loading() {
  return (
    <section aria-label="Tool" className="panel mt-8 p-6 text-sm text-ink-500">
      Loading the tool…
    </section>
  );
}

// Each tool is its own chunk, so a page only downloads the code of the tool it shows.
const CombineTool = dynamic(() => import("./combine-tool").then((m) => m.CombineTool), { loading: Loading });

/** The in-browser tool a `kind: "browser"` page shows. None of them uploads a picture. */
export function BrowserTool({ slug, engine, prompt }: { slug: string; engine: BrowserEngine; prompt: string }) {
  switch (engine) {
    case "combine":
      return <CombineTool slug={slug} prompt={prompt} />;
  }
}
