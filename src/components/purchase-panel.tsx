"use client";

import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { isPlan, startCheckout, usePacks } from "@/lib/checkout";
import type { Locale, MessageKey, Translate } from "@/lib/i18n";
import {
  CREDIT_PACKS,
  SUBSCRIPTION_PLANS,
  formatPrice,
  planPriceLabel,
  pricePerCredit,
  toClientPack,
  toClientPlan,
  type ClientPack,
  type ClientPlan,
} from "@/lib/pricing";
import { SUPPORT_EMAIL } from "@/lib/site";
import type { Account } from "@/lib/types";

import { useLocale, useT } from "./locale-provider";
import { useSession } from "./session-provider";

/** How long the buttons stay busy after the visitor was sent to the payment page, if the browser never left. */
const REDIRECT_PATIENCE_MS = 20_000;

type Offer = ClientPack | ClientPlan;

/** "Nov 19, 2026" from a Unix time. */
function formatDay(seconds: number, locale: Locale): string {
  return new Date(seconds * 1000).toLocaleDateString(locale === "en" ? "en-US" : locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const OFFER_NAMES: Record<string, MessageKey> = {
  starter: "offer.starter.name",
  creator: "offer.creator.name",
  studio: "offer.studio.name",
  weekly: "offer.weekly.name",
  monthly: "offer.monthly.name",
};
const OFFER_TAGS: Record<string, MessageKey> = { "Most popular": "offer.tag.popular", "Best value": "offer.tag.best" };

/** The name of a pack or plan in the language of the page; a name this table does not know is shown as it is. */
function offerName(offer: { id: string; name: string }, t: Translate): string {
  const key = OFFER_NAMES[offer.id];
  return key ? t(key) : offer.name;
}

function planName(id: string, t: Translate): string {
  const plan = SUBSCRIPTION_PLANS.find((item) => item.id === id);
  return plan ? offerName(plan, t) : id;
}

function OfferCard({
  offer,
  busy,
  disabled,
  closed,
  current,
  onBuy,
}: {
  offer: Offer;
  busy: boolean;
  disabled: boolean;
  /** Buying is not open yet: the offer is still shown with its price, and its button says so. */
  closed: boolean;
  /** The visitor already has this subscription. */
  current: boolean;
  onBuy: () => void;
}) {
  const t = useT();
  const plan = isPlan(offer);
  const price = plan ? planPriceLabel(offer, t) : formatPrice(offer.priceCents);
  const name = offerName(offer, t);
  const tag = offer.tag ? t(OFFER_TAGS[offer.tag] ?? "offer.tag.popular") : null;
  // What the offer is, said once on the card: the credits first, then what they cost. How a pack or a plan works (never
  // expires, renews until cancelled) is said once above the cards, and the button only says what pressing it does.
  return (
    <li
      className={`relative flex items-center justify-between gap-3 rounded-2xl border bg-white p-4 sm:flex-col sm:items-stretch sm:justify-start sm:gap-0 ${
        offer.tag ? "border-brand-500 shadow-soft ring-1 ring-brand-500" : "border-ink-200"
      }`}
    >
      {offer.tag && (
        <span className="absolute -top-2.5 left-4 rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
          {OFFER_TAGS[offer.tag] ? tag : offer.tag}
        </span>
      )}
      <div className="min-w-0">
        <h3 className="text-sm font-medium text-ink-600">{name}</h3>
        <p className="text-2xl font-bold leading-tight text-ink-950 sm:text-3xl">
          {offer.credits} <span className="text-sm font-semibold text-ink-600 sm:text-base">{t("offer.creditsWord")}</span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-sm">
          <span className="whitespace-nowrap font-semibold text-ink-900">{price}</span>
          <span className="whitespace-nowrap text-xs text-ink-500">{t("offer.each", { price: pricePerCredit(offer) })}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled || current}
        aria-label={t(plan ? "offer.aria.subscribe" : "offer.aria.buy", { name, credits: offer.credits, price })}
        className={`shrink-0 whitespace-nowrap sm:mt-4 ${offer.tag ? "btn-primary" : "btn-secondary"}`}
      >
        {busy ? t("offer.opening") : current ? t("offer.current") : closed ? t("offer.soon") : plan ? t("offer.subscribe") : t("offer.buy")}
      </button>
    </li>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="mt-0.5 shrink-0">
      <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The thing most buyers are after, said in one line where they pay: any purchase takes the watermark off every design. */
function WatermarkPerk() {
  const t = useT();
  return (
    <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      <CheckIcon />
      <span>
        <strong className="font-semibold">{t("perk.strong")}</strong>
        {t("perk.rest")}
      </span>
    </p>
  );
}

/** What the visitor's subscription is doing, and the way to manage it (cancel, change the card, receipts). */
export function SubscriptionStatus({ account }: { account: Account }) {
  const t = useT();
  const locale = useLocale();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sub = account.subscription;
  if (!sub) return null;

  async function manage() {
    setOpening(true);
    setError(null);
    // Opened from a click, in a new tab, so what the visitor was doing stays as it is.
    const popup = window.open("", "_blank");
    try {
      if (popup) popup.opener = null;
    } catch {
      // ignore
    }
    const res = await api.subscriptionPortal();
    setOpening(false);
    if (res.code !== 200 || !res.data?.url) {
      popup?.close();
      setError(res.message || t("sub.portalError"));
      return;
    }
    if (popup && !popup.closed) popup.location.href = res.data.url;
    else window.location.href = res.data.url;
  }

  const name = planName(sub.plan, t);
  const end = sub.period_end ? formatDay(sub.period_end, locale) : null;
  const text =
    sub.status === "canceling"
      ? end
        ? t("sub.canceling.end", { name, end })
        : t("sub.canceling", { name })
      : sub.status === "past_due"
        ? t("sub.pastDue", { name })
        : end
          ? t("sub.active.end", { name, end })
          : t("sub.active", { name });
  return (
    <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-sm text-ink-800">
      <p className="font-medium">{text}</p>
      {account.sub_credits > 0 && account.sub_expires_at && (
        <p className="mt-0.5 text-xs text-ink-700">
          {t("sub.credits", { n: account.sub_credits, date: formatDay(account.sub_expires_at, locale) })}
        </p>
      )}
      <p className="mt-2">
        <button type="button" onClick={() => void manage()} disabled={opening} className="text-xs font-semibold underline">
          {opening ? t("offer.opening") : t("sub.manage")}
        </button>
        <span className="text-xs text-ink-500">{t("sub.manageHint")}</span>
      </p>
      {error && <p className="mt-1 text-xs text-brand-700">{error}</p>}
    </div>
  );
}

function RestoreForm() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    const res = await api.sendRestoreLink(email);
    setSending(false);
    setMessage({ ok: res.code === 200, text: res.message });
    trackEvent("restore_request", { result: res.code === 200 ? "sent" : "error" });
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-ink-700 underline">
        {t("restore.open")}
      </button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <label htmlFor="restore-email" className="block text-xs font-medium text-ink-800">
        {t("restore.label")}
      </label>
      <div className="flex gap-2">
        <input
          id="restore-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={sending} className="btn-primary shrink-0 px-4 py-2.5">
          {sending ? t("restore.sending") : t("restore.send")}
        </button>
      </div>
      {message && (
        <p className={`text-xs ${message.ok ? "text-ink-700" : "text-brand-700"}`} role="status">
          {message.text}
        </p>
      )}
    </form>
  );
}

/**
 * The credit packs and the subscription plans with their buy buttons. Paying happens on Waffo's page, which this tab
 * is sent to (see startCheckout). The forms on the page keep their settings for the trip (see checkout-draft.ts), the
 * Back button brings the page back with its buttons free, and after "Return to merchant" PurchaseReturn waits for the
 * credits. In `compact` mode (inside a form that ran out of credits) the two kinds sit behind a small switch.
 */
export function PurchasePanel({
  returnPath,
  source,
  compact = false,
  perk = true,
}: {
  returnPath?: string;
  source: string;
  compact?: boolean;
  /** Say that buying removes the watermark. Left out where the page says it in its own way, and for an account that has paid. */
  perk?: boolean;
}) {
  const t = useT();
  const { account } = useSession();
  const catalog = usePacks();
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<"packs" | "plans">("packs");
  const patience = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (patience.current) clearTimeout(patience.current);
    },
    [],
  );

  async function onBuy(offer: Offer) {
    setError(null);
    setBuying(offer.id);
    try {
      // Without a given path the buyer comes back to the page they are on.
      await startCheckout(offer, returnPath ?? window.location.pathname, source, {
        // The browser brought this page back from the payment page: the buttons are free again.
        onRestore: () => {
          if (patience.current) clearTimeout(patience.current);
          setBuying(null);
        },
      });
      // The page is on its way to Waffo, so the button stays busy. A navigation the browser refuses must not leave the
      // buttons stuck for good.
      patience.current = setTimeout(() => setBuying(null), REDIRECT_PATIENCE_MS);
    } catch (e) {
      setError((e as Error).message);
      setBuying(null);
    }
  }

  // The packs, the plans and their prices are always on the page, also before the catalog has loaded and while buying is
  // not open yet, so what is sold, for how much and on what terms can be read without opening checkout.
  const open = catalog.loaded && catalog.enabled;
  const packs: ClientPack[] = open ? catalog.packs : CREDIT_PACKS.map(toClientPack);
  const plans: ClientPlan[] = open ? catalog.plans : SUBSCRIPTION_PLANS.map(toClientPlan);
  const closed = catalog.loaded && !catalog.enabled;
  const running = account?.subscription && account.subscription.status !== "canceling" ? account.subscription : null;
  const buyer = account?.tools?.buyer === true;

  const renderOffers = (offers: Offer[]) => (
    <ul className={`grid gap-3 pt-3 sm:gap-4 ${offers.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
      {offers.map((offer) => (
        <OfferCard
          key={offer.id}
          offer={offer}
          busy={buying === offer.id}
          disabled={!open || buying !== null || (isPlan(offer) && running !== null)}
          closed={closed}
          current={isPlan(offer) && running?.plan === offer.id}
          onBuy={() => void onBuy(offer)}
        />
      ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      {account?.subscription && <SubscriptionStatus account={account} />}

      {perk && !buyer && <WatermarkPerk />}

      {compact && (
        <div role="tablist" aria-label={t("buy.howTo")} className="flex gap-1 rounded-full bg-ink-100 p-1 text-sm font-medium">
          {(
            [
              ["packs", t("buy.packs")],
              ["plans", t("buy.plans")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={kind === id}
              onClick={() => setKind(id)}
              className={`flex-1 rounded-full px-3 py-1.5 transition ${
                kind === id ? "bg-white text-ink-950 shadow-sm" : "text-ink-600 hover:text-ink-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {(!compact || kind === "packs") && (
        <section aria-labelledby={compact ? undefined : "packs-heading"}>
          {!compact && (
            <h2 id="packs-heading" className="text-lg font-semibold text-ink-950">
              {t("buy.packs")}
            </h2>
          )}
          <p className="text-sm text-ink-700">{t("buy.packsNote")}</p>
          {renderOffers(packs)}
        </section>
      )}

      {(!compact || kind === "plans") && (
        <section aria-labelledby={compact ? undefined : "plans-heading"}>
          {!compact && (
            <h2 id="plans-heading" className="text-lg font-semibold text-ink-950">
              {t("buy.plans")}
            </h2>
          )}
          <p className="text-sm text-ink-700">{t("buy.plansNote")}</p>
          {renderOffers(plans)}
        </section>
      )}

      {closed && (
        <p className="rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm text-ink-700">
          {t("buy.closed.a")}{" "}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}?subject=PiCraft%20credits`}>
            {SUPPORT_EMAIL}
          </a>{" "}
          {t("buy.closed.b")}
        </p>
      )}

      {error && <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{error}</p>}

      <p className="text-xs text-ink-500">
        {compact ? (
          <>{t("buy.footer.compact")}</>
        ) : (
          <>
            {t("buy.footer.a")} <strong className="font-medium text-ink-700">{t("sub.manage")}</strong>
            {t("buy.footer.c")}{" "}
          </>
        )}
        {t("buy.see")}{" "}
        <Link href="/terms#purchases" className="underline">
          {t("buy.terms")}
        </Link>
        {t("buy.end")}
      </p>
      {catalog.canRestore && <RestoreForm />}
    </div>
  );
}
