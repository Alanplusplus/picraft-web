"use client";

import { useEffect, useRef } from "react";

import { trackEvent } from "@/lib/analytics";
import { usePacks } from "@/lib/checkout";
import type { TaskView } from "@/lib/types";

import { PurchasePanel } from "./purchase-panel";

/**
 * The window behind "Remove watermark": it shows the design that has the watermark and the packs and plans. Paying takes the
 * visitor to Waffo in this tab and back; the design is then loaded again and comes without the watermark, together with
 * everything else the account made before (the server shows the clean files to an account that has paid).
 *
 * `source` is the page it was opened from; the same `purchase_prompt_view` event as the credits window is sent, with
 * source "watermark", so both ways into the payment can be read side by side.
 */
export function WatermarkDialog({
  open,
  onClose,
  task,
  sceneName,
  source,
}: {
  open: boolean;
  onClose: () => void;
  task: TaskView;
  /** The name of the maker, for the line under the picture. */
  sceneName: string;
  /** Where the design is shown: right after a generation, or from My files. */
  source: "generator" | "history";
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const catalog = usePacks();
  const picture = task.thumb_url ?? task.preview_url;

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    if (!element.open) element.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  useEffect(() => {
    if (open && catalog.loaded) trackEvent("purchase_prompt_view", { source: "watermark", placement: source, can_buy: catalog.enabled });
  }, [open, catalog.loaded, catalog.enabled, source]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="watermark-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      // Inside My files the window sits in another one that steps through designs with the arrow keys.
      onKeyDown={(event) => event.stopPropagation()}
      className="m-auto max-h-[94vh] w-[min(100%-1rem,38rem)] overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-ink-950/60 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">One step left</p>
          <h2 id="watermark-dialog-title" className="mt-1 text-xl font-bold tracking-tight text-ink-950">
            Remove the watermark
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-ink-500 hover:bg-ink-100 hover:text-ink-900"
        >
          ×
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-xl border border-ink-200 bg-ink-50 p-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-ink-400">
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture} alt="" className="h-full w-full object-cover" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink-950">{sceneName}</p>
          <p className="text-xs text-ink-600">Your design, as it is now: with the picraft.ai watermark</p>
        </div>
        <span className="shrink-0 rounded-full border border-ink-200 bg-white px-2.5 py-1 text-xs font-semibold text-ink-900">
          No watermark
        </span>
      </div>

      <p className="mt-4 text-sm text-ink-700">
        Buy credits or a plan and this design is yours without the watermark right away, and so is everything you make
        from then on. The credits are for making more.
      </p>
      <div className="mt-3">
        <PurchasePanel source="watermark" compact />
      </div>
    </dialog>
  );
}
