import type { Metadata } from "next";

import { HistoryList, HistoryNotice } from "@/components/history-list";
import { getScenes } from "@/lib/scenes";
import { FILE_RETENTION_DAYS } from "@/lib/site";

export const metadata: Metadata = {
  title: "My files",
  description: `Your recent PiCraft designs on this device, kept for ${FILE_RETENTION_DAYS} days. This page is private and not indexed.`,
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  const scenes = Object.fromEntries([
    // The two free-form generators were removed on 2026-12-01; files made with them stay for their retention days.
    ["text-to-image", { name: "Text to image", summary: "An image made from a description.", path: "/create" }],
    ["image-to-image", { name: "Image to image", summary: "An image made from your photos and a description.", path: "/create" }],
    ...getScenes().map((scene) => [
      scene.slug,
      { name: scene.name, summary: scene.summary, path: `/create/${scene.slug}` },
    ]),
    // The edits of a finished design are designs of their own, made by the buttons under a picture.
    ["upscale", { name: "Enlarged image", summary: "A picture enlarged 2× or 4× with AI super-resolution.", path: "/create" }],
    ["cutout", { name: "Background removed", summary: "A picture cut out on a transparent background.", path: "/create" }],
    ["enhance", { name: "Enhanced image", summary: "A picture sharpened and cleaned up with AI, at the same size.", path: "/create" }],
  ]);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">My files</h1>
      <p className="mt-2 text-sm text-ink-500">Everything you&apos;ve made on this device.</p>
      <div className="mt-8">
        <HistoryList scenes={scenes} />
      </div>
      <HistoryNotice />
    </div>
  );
}
