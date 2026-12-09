"use client";

import Link from "@/components/link";

import { usePacks } from "@/lib/checkout";

import { useLocale, useT } from "./locale-provider";
import { useSession } from "./session-provider";

function SparkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden className="shrink-0 text-brand-600">
      <path d="M8 .75c.3 0 .56.2.64.5l.9 3.1a3.4 3.4 0 0 0 2.3 2.3l3.1.9a.67.67 0 0 1 0 1.28l-3.1.9a3.4 3.4 0 0 0-2.3 2.3l-.9 3.1a.67.67 0 0 1-1.28 0l-.9-3.1a3.4 3.4 0 0 0-2.3-2.3l-3.1-.9a.67.67 0 0 1 0-1.28l3.1-.9a3.4 3.4 0 0 0 2.3-2.3l.9-3.1A.67.67 0 0 1 8 .75Z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <line x1="6" y1="1.5" x2="6" y2="10.5" />
      <line x1="1.5" y1="6" x2="10.5" y2="6" />
    </svg>
  );
}

/**
 * The credit balance with a button to buy more, in one link to the Pricing page. It is not a menu: My files has its own
 * place in the bar, and buying is the one thing a balance is for.
 */
export function AccountMenu() {
  const t = useT();
  const locale = useLocale();
  const { account, ready } = useSession();
  const { enabled } = usePacks();

  if (!ready || !account) {
    return <div className="h-10 w-28 animate-pulse rounded-full bg-ink-100" aria-hidden />;
  }

  const unit = t(account.credits === 1 ? "account.credit.one" : "account.credit.other");
  // Once credits can be bought the balance is no longer "free" credits.
  const text = enabled ? unit : t("account.freePrefix", { unit });
  const expiring =
    account.sub_credits > 0 && account.sub_expires_at
      ? t("account.expiring", {
          n: account.sub_credits,
          date: new Date(account.sub_expires_at * 1000).toLocaleDateString(locale === "en" ? "en-US" : locale, { month: "short", day: "numeric" }),
        })
      : null;
  const action = account.subscription ? t("account.action.plan") : enabled ? t("account.action.buy") : t("account.action.pricing");
  const title = [t("account.have", { n: account.credits, text }), expiring, `${action}.`].filter(Boolean).join(" ");

  return (
    <Link
      href="/pricing"
      title={title}
      aria-label={`${account.credits} ${text}. ${action}`}
      className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink-200 bg-white py-1 pl-3 pr-1 text-sm font-semibold text-ink-900 shadow-sm transition hover:border-ink-300 hover:bg-ink-50"
    >
      <SparkIcon />
      <span>
        {account.credits}
        <span className="hidden sm:inline"> {text}</span>
      </span>
      {enabled && (
        <span className="flex h-7 items-center gap-1 rounded-full bg-brand-600 px-2 text-xs font-semibold text-white sm:px-2.5">
          <PlusIcon />
          <span className="hidden sm:inline">{t("account.buy")}</span>
        </span>
      )}
    </Link>
  );
}
