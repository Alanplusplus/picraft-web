"use client";

import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { consumeCheckoutContext, type CheckoutContext } from "@/lib/checkout";
import type { MessageKey } from "@/lib/i18n";

import { useT } from "./locale-provider";
import { useSession } from "./session-provider";

const CHECK_EVERY_MS = 5000;
const MAX_CHECKS = 24;

type Notice = { tone: "ok" | "wait" | "bad"; text: string };
type Arrival = { kind: "purchase"; context: CheckoutContext | null } | { kind: "restore"; outcome: string };

const RESTORE_NOTICES: Record<string, { tone: Notice["tone"]; key: MessageKey }> = {
  ok: { tone: "ok", key: "return.restore.ok" },
  none: { tone: "bad", key: "return.restore.none" },
  expired: { tone: "bad", key: "return.restore.expired" },
};

/** What the visitor came back with, taken out of the address so a reload does not repeat it. */
function takeArrival(): Arrival | null {
  const params = new URLSearchParams(window.location.search);
  const purchase = params.get("purchase") === "success";
  const restore = params.get("restore");
  if (!purchase && !restore) {
    // A checkout that was left without paying: the page was loaded again (not kept by the browser) and nothing came back
    // with it. This is how an abandoned payment page is counted when the browser did not keep the page.
    const left = consumeCheckoutContext();
    if (left) trackEvent("checkout_returned", { pack: left.pack, kind: left.kind, source: left.source });
    return null;
  }
  params.delete("purchase");
  params.delete("restore");
  const rest = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  if (purchase) return { kind: "purchase", context: consumeCheckoutContext() };
  return { kind: "restore", outcome: restore && restore in RESTORE_NOTICES ? restore : "expired" };
}

/**
 * Runs on every page and reacts to the two things a visitor can come back with:
 *   ?purchase=success   from Waffo's payment page ("Return to merchant"): make sure the credits are there, asking
 *                       Waffo directly if the webhook has not delivered them yet, and say so.
 *   ?restore=ok|none|expired   from the restore-by-email link: say what happened.
 */
export function PurchaseReturn() {
  const t = useT();
  const { ready, refresh } = useSession();
  const [notice, setNotice] = useState<Notice | null>(null);
  // Read once: React runs effects twice in development, and the second run must not find the address already clean.
  const arrival = useRef<Arrival | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    if (arrival.current === undefined) arrival.current = takeArrival();
    const current = arrival.current;
    if (!current) return;

    let stop = false;
    void (async () => {
      if (current.kind === "restore") {
        setNotice({ tone: RESTORE_NOTICES[current.outcome].tone, text: t(RESTORE_NOTICES[current.outcome].key) });
        trackEvent("restore_return", { result: current.outcome });
        await refresh();
        return;
      }
      setNotice({ tone: "wait", text: t("return.confirming") });
      for (let attempt = 0; attempt < MAX_CHECKS && !stop; attempt += 1) {
        const res = await api.confirmPayment();
        if (stop) return;
        const status = res.data?.status;
        if (status === "granted" || status === "settled") {
          await refresh();
          if (stop) return;
          setNotice({
            tone: "ok",
            text: current.context
              ? t("return.confirmedN", { n: current.context.credits })
              : t("return.confirmed"),
          });
          trackEvent("purchase_return", { result: status, pack: current.context?.pack, kind: current.context?.kind });
          return;
        }
        if (status === "disabled") return;
        await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
      }
      if (!stop) {
        setNotice({
          tone: "wait",
          text: t("return.pending"),
        });
        trackEvent("purchase_return", { result: "pending" });
      }
    })();
    return () => {
      stop = true;
    };
  }, [ready, refresh, t]);

  if (!notice) return null;
  const tone =
    notice.tone === "ok"
      ? "border-ink-900 bg-white text-ink-900"
      : notice.tone === "bad"
        ? "border-brand-700 bg-brand-50 text-brand-700"
        : "border-ink-300 bg-ink-50 text-ink-800";
  return (
    <div className={`border-b px-4 py-2.5 text-center text-sm font-medium ${tone}`} role="status">
      {notice.text}{" "}
      <button type="button" onClick={() => setNotice(null)} className="ml-2 underline">
        {t("return.dismiss")}
      </button>
    </div>
  );
}
