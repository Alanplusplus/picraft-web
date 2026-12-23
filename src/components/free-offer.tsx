"use client";

import { useEffect } from "react";

import { trackEvent } from "@/lib/analytics";
import { plural } from "@/lib/i18n";

import { useT } from "./locale-provider";

/**
 * Tells a visitor who has not bought anything that designs are waiting for them at no cost. Without it the form only
 * says "Create · 1 credit", which reads like something to pay for. It is part of the form, not a window over the page.
 */
export function FreeOffer({ scene, designs, fromPhoto }: { scene: string; designs: number; fromPhoto: boolean }) {
  const t = useT();

  useEffect(() => {
    trackEvent("free_offer_view", { scene });
  }, [scene]);

  return (
    <div className="flex items-start gap-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 text-emerald-950" role="status">
      <span aria-hidden className="text-2xl leading-none">
        🎁
      </span>
      <div>
        <p className="text-base font-bold">{plural(t, "free.title", designs)}</p>
        <p className="mt-0.5 text-sm">{fromPhoto ? t("free.photo") : t("free.form")}</p>
        <p className="mt-1 text-xs text-emerald-800">{t("free.watermark")}</p>
      </div>
    </div>
  );
}
