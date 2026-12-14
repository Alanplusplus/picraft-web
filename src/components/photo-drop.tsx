"use client";

import { useState } from "react";

import { useTr } from "@/components/locale-provider";
import { msg } from "@/lib/i18n";

const DEFAULT_HINT = msg("Drop it here or click to choose. JPG, PNG or WebP, up to 12 MB.");

/**
 * The drop box of the in-browser tools: drag pictures in or click to choose. It only hands the files on; checking and
 * reading them is up to the tool. `multiple` lets the visitor pick several at once.
 */
export function PhotoDrop({
  prompt,
  hint = DEFAULT_HINT,
  multiple = false,
  busy = false,
  compact = false,
  accept = "image/jpeg,image/png,image/webp",
  onFiles,
}: {
  prompt: string;
  hint?: string;
  multiple?: boolean;
  busy?: boolean;
  /** A smaller box, for adding more pictures next to the ones already chosen. */
  compact?: boolean;
  /** The file types the box offers in the file chooser. */
  accept?: string;
  onFiles: (files: File[]) => void;
}) {
  const tr = useTr();
  const [dragging, setDragging] = useState(false);

  function take(list: FileList | null) {
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        take(event.dataTransfer.files);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition focus-within:ring-2 focus-within:ring-ink-900 ${
        compact ? "py-6" : "py-12"
      } ${dragging ? "border-brand-500 bg-brand-50" : "border-ink-300 bg-white hover:border-ink-500"}`}
    >
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
      <span className="text-base font-semibold text-ink-900">{busy ? tr("Reading the picture…") : prompt}</span>
      <span className="mt-1 text-sm text-ink-500">{hint === DEFAULT_HINT ? tr(hint) : hint}</span>
    </label>
  );
}
