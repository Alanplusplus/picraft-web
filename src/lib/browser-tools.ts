/**
 * The free tools that run entirely in the visitor's browser and never upload a picture (`kind: "browser"` in
 * `src/data/tools/<slug>.json`). Each one is an `engine`: the component that `components/browser-tool.tsx` loads for it.
 * This file has no server-only imports so the client component can share the type with `lib/tools.ts`.
 */
export const BROWSER_ENGINES = ["combine", "splitter"] as const;

export type BrowserEngine = (typeof BROWSER_ENGINES)[number];

export function isBrowserEngine(value: string): value is BrowserEngine {
  return (BROWSER_ENGINES as readonly string[]).includes(value);
}
