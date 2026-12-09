import type { Metadata } from "next";

import { SceneView, sceneMetadata } from "@/components/views/scene";
import { validateInternalLinks } from "@/lib/links";
import { logLocalizedIndexability } from "@/lib/localized";
import { getScenes, logIndexability } from "@/lib/scenes";

export const dynamicParams = false;

export function generateStaticParams() {
  logIndexability();
  logLocalizedIndexability();
  // Fails the production build when any content file links to a page that does not exist.
  validateInternalLinks();
  return getScenes().map((scene) => ({ scene: scene.slug }));
}

export async function generateMetadata({ params }: PageProps<"/create/[scene]">): Promise<Metadata> {
  return sceneMetadata("en", (await params).scene);
}

export default async function ScenePage({ params }: PageProps<"/create/[scene]">) {
  return <SceneView locale="en" slug={(await params).scene} />;
}
