import type { Metadata } from "next";

import { HistoryList, HistoryNotice } from "@/components/history-list";
import { msg, type Locale } from "@/lib/i18n";
import { getLocalizedScenes } from "@/lib/localized";
import { FILE_RETENTION_DAYS } from "@/lib/site";
import { getTr } from "@/lib/tm";

const LEGACY_SCENES = [
  {
    slug: "text-to-image",
    name: msg("Text to image"),
    summary: msg("An image made from a description."),
    path: "/create",
  },
  {
    slug: "image-to-image",
    name: msg("Image to image"),
    summary: msg("An image made from your photos and a description."),
    path: "/create",
  },
  {
    slug: "upscale",
    name: msg("Enlarged image"),
    summary: msg("A picture enlarged 2× or 4× with AI super-resolution."),
    path: "/create",
  },
  {
    slug: "cutout",
    name: msg("Background removed"),
    summary: msg("A picture cut out on a transparent background."),
    path: "/create",
  },
  {
    slug: "enhance",
    name: msg("Enhanced image"),
    summary: msg("A picture sharpened and cleaned up with AI, at the same size."),
    path: "/create",
  },
] as const;

export function historyMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return {
    title: tr("My files"),
    description: tr("Your recent PiCraft designs on this device, kept for {days} days. This page is private and not indexed.", {
      days: FILE_RETENTION_DAYS,
    }),
    robots: { index: false, follow: false },
  };
}

export function HistoryView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const scenes = Object.fromEntries([
    ...LEGACY_SCENES.map((item) => [item.slug, { name: tr(item.name), summary: tr(item.summary), path: item.path }]),
    ...getLocalizedScenes(locale).map((scene) => [
      scene.slug,
      { name: scene.name, summary: scene.summary, path: `/create/${scene.slug}` },
    ]),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">{tr("My files")}</h1>
      <p className="mt-2 text-sm text-ink-500">{tr("Everything you've made on this device.")}</p>
      <div className="mt-8">
        <HistoryList scenes={scenes} />
      </div>
      <HistoryNotice />
    </div>
  );
}