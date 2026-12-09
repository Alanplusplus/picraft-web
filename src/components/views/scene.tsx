import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ScenePageView } from "@/components/scene-page-view";
import type { Locale } from "@/lib/i18n";
import { getLocalizedScene } from "@/lib/localized";
import { pageMetadata } from "@/lib/seo";

/** A maker's page, `/create/<maker>`, in a language. */
export function sceneMetadata(locale: Locale, slug: string): Metadata {
  const scene = getLocalizedScene(slug, locale);
  if (!scene) return {};
  return pageMetadata({
    absoluteTitle: scene.seo.title,
    description: scene.seo.description,
    path: `/create/${slug}`,
    locale,
    ownShareImage: true,
  });
}

export function SceneView({ locale, slug }: { locale: Locale; slug: string }) {
  const scene = getLocalizedScene(slug, locale);
  if (!scene) notFound();
  return <ScenePageView scene={scene} locale={locale} />;
}
