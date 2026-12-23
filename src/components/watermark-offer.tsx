"use client";

import { useEffect, useRef, useState } from "react";

import { trackEvent } from "@/lib/analytics";
import { startCheckout, usePacks } from "@/lib/checkout";
import { CREDIT_PACKS, formatPrice, toClientPack } from "@/lib/pricing";

import Link from "./link";
import { useT } from "./locale-provider";
import { useSession } from "./session-provider";

/** How long the button stays busy after the visitor was sent to the payment page, if the browser never left. */
const REDIRECT_PATIENCE_MS = 20_000;

/**
 * The offer under a design that carries the watermark. It says the price and its button goes straight to the payment
 * page for the smallest pack; the other packs and the plans are one link away. This is also what a visitor sees when
 * that design used the last free credit, so it says so.
 */
export function WatermarkOffer({
  scene,
  source,
  onOtherPacks,
}: {
  scene: string;
  source: string;
  onOtherPacks: () => void;
}) {
  const t = useT();
  const { account } = useSession();
  const catalog = usePacks();
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const patience = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pack = catalog.packs[0] ?? toClientPack(CREDIT_PACKS[0]);
  const price = formatPrice(pack.priceCents);

  useEffect(
    () => () => {
      if (patience.current) clearTimeout(patience.current);
    },
    [],
  );

  async function buy() {
    trackEvent("watermark_cta_click", { scene, source, action: "checkout" });
    setError(null);
    setBuying(true);
    try {
      await startCheckout(pack, window.location.pathname, "watermark_offer", {
        onRestore: () => {
          if (patience.current) clearTimeout(patience.current);
          setBuying(false);
        },
      });
      patience.current = setTimeout(() => setBuying(false), REDIRECT_PATIENCE_MS);
    } catch (e) {
      setError((e as Error).message);
      setBuying(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-brand-500 bg-brand-50 p-3 text-sm text-ink-800" role="status">
      {account?.credits === 0 && <p className="text-xs font-semibold text-brand-700">{t("result.watermark.lastFree")}</p>}
      <p className="font-medium text-ink-950">{t("result.watermark.title")}</p>
      <p className="mt-0.5 text-ink-700">{t("result.watermark.offer", { price, n: pack.credits })}</p>
      <button
        type="button"
        onClick={() => void buy()}
        disabled={buying || !catalog.loaded}
        className="btn-primary mt-2.5 w-full"
      >
        {buying ? t("offer.opening") : t("result.watermark.removeFor", { price })}
      </button>
      {error && <p className="mt-2 text-xs text-brand-700">{error}</p>}
      <p className="mt-2 text-center">
        <button
          type="button"
          onClick={() => {
            trackEvent("watermark_cta_click", { scene, source, action: "packs" });
            onOtherPacks();
          }}
          className="text-xs font-semibold text-ink-800 underline underline-offset-2"
        >
          {t("result.watermark.other")}
        </button>
      </p>
      <p className="mt-2 text-center text-xs text-ink-500">
        {t("buy.footer.compact")}
        {t("buy.see")}{" "}
        <Link href="/terms#purchases" className="underline">
          {t("buy.terms")}
        </Link>
        {t("buy.end")}
      </p>
    </div>
  );
}
