/**
 * What PiCraft sells. This file is the one source of truth: the checkout takes the credits and the price from
 * here, never from the browser. The Waffo product behind each pack and plan must be created with exactly
 * `priceCents` (USD); the webhook warns when a payment differs.
 *
 * Two ways to buy credits:
 *   - credit packs: a one-time payment, the credits never expire;
 *   - subscriptions, weekly or monthly: the credits of each paid period are valid for that period only. They do not
 *     roll over, the next payment replaces what is left, and spending takes the expiring credits first.
 *
 * How the prices were set. A credit costs what the image model charges for one image: about $0.046 to $0.051 for a
 * 1K design (measured 2026-11-30, see below), up to about $0.07 for a 2K Nano Banana design (the roughly $0.002 of
 * super-resolution that used to come on top is gone since 2026-12-10), so $0.055 is used as the cost of a credit and
 * $0.07 as the bad case. Waffo Pancake (merchant of
 * record) keeps 3.9% + $0.50 of every card payment and 1% of what is paid out, and the listed price includes sales tax
 * or VAT (up to about 20% for buyers in the EU). The fixed $0.50 is why small payments are poor, and why a margin
 * counted on the model cost alone would be misleading.
 *
 * Re-priced on 2026-12-01 at the owner's request: credits are to be worth more and the prices are not to sit on the
 * cost line, because PiCraft sells makers (and later higher-priced generation tools) and free image tools, not
 * cheap model calls. The dollar prices did not change, so the Waffo products keep their prices; the credits per payment
 * went down (packs 30/100/400 became 20/65/190, plans 60/150 became 35/80). Before this, on 2026-11-12, they had gone
 * up the other way ("too expensive"), and at $0.055 a credit the Studio pack and the Monthly plan lost money.
 * Net margin = (price - VAT - Waffo fee - payout fee - credits x cost) / price, for an EU buyer (20% VAT) who uses
 * every credit. Raw margin is price against the model cost only. At a credit cost of $0.055:
 *
 *   Starter   20 credits  $2.99   $0.150 a credit   net 25%   raw 63%
 *   Creator   65 credits  $8.99   $0.138 a credit   net 33%   raw 60%
 *   Studio   190 credits $24.99   $0.132 a credit   net 35%   raw 58%
 *   Weekly    35 credits  $4.99   $0.143 a credit   net 30%   raw 61%   (every week)
 *   Monthly   80 credits  $9.99   $0.125 a credit   net 29%   raw 56%   (every month)
 *
 * Net margin by cost of a credit ($0.03 / $0.04 / $0.05 / $0.055 / $0.07), in %:
 *   Starter 42 / 35 / 28 / 25 / 15, Creator 51 / 44 / 37 / 33 / 22, Studio 54 / 46 / 38 / 35 / 23,
 *   Weekly 47 / 40 / 33 / 30 / 19, Monthly 49 / 41 / 33 / 29 / 17.
 * Without VAT the net margin is 16 points higher, and the credits of a subscription that are not used by the end of its
 * period are pure margin. The old table (30/100/400/60/150) was 7 / 12 / -11 / 2 / -9 at $0.055. A credit is cheaper
 * per pack as the pack grows and the Monthly plan has the lowest price per credit, because its credits expire.
 * A maker that costs more to run, or that is worth more to the buyer, can ask for more than 1 credit (`cost` in its
 * scene file); the credits are the unit, so that does not need a new price list.
 *
 * What a design costs in credits: 1 for every maker (data/scenes/*.json). A maker asks the model for one image at 1K
 * and medium quality (the backend never asks for the model's own "auto", which cost twice as much). Measured on
 * 2026-11-30: GPT Image 2.6 through the Vercel AI Gateway ($30 per million image tokens) about $0.051 at 1K and medium;
 * Nano Banana 2.1 (Google's API: $30 per million image tokens, $7.50 per million text and thinking tokens) about $0.046
 * at 1K. The backend logs "cost=" on every "vercel image ok" line, so this can be checked again.
 *   Relays are cheaper than the official prices (kie.ai, as listed on 2026-11-30: Nano Banana 2.1 $0.02 / $0.03 / $0.045
 *   at 1K / 2K / 4K, GPT Image 2.6 Flare at $27 per million image tokens, GPT Image 2.6 Economy $0.025 per 1K image),
 *   but they were too slow and not always the real model, so PiCraft does not use them. Reselling images at the
 *   official price has no margin, which is why the free-form generators were removed on 2026-12-01 and PiCraft sells
 *   makers for jobs that come with a spec; see the owner's notes of 2026-11-30 and 2026-12-01 in seo-context.mdc.
 * Re-do this table when the model prices or the Waffo fees change, and when the Waffo products' descriptions are
 * updated, keep the credit counts there in step with this file.
 *
 * What costs credits and what does not (2026-12-01). Tools come in three tiers, by what running them costs:
 *   1. makes a picture with an AI model: credits (the makers, and later the higher-priced generation tools);
 *   2. runs on our servers without an AI model (remove background, enhance; backend/app/services/edits.py, about
 *      a cent or less per call): no credits, but a number of uses per rolling 24 hours, `TOOL_ALLOWANCE` below,
 *      with the larger number for an account that has bought a credit pack or a subscription;
 *   3. runs in the browser (the free editor, the image size checker under /tools): free and unlimited. The other pages
 *      under /tools (remove background, enhance) upload a picture and belong to tier 2.
 * A new tool goes in the tier that matches where its cost is.
 */
import { makeT, msg, type Translate } from "./i18n";

export type PackId = "starter" | "creator" | "studio";
export type PlanId = "weekly" | "monthly";

export interface CreditPack {
  id: PackId;
  name: string;
  credits: number;
  /** USD cents. */
  priceCents: number;
  /** A short label on the card, such as "Most popular". */
  tag?: string;
}

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  /** Credits granted with every payment. */
  credits: number;
  /** USD cents per period. */
  priceCents: number;
  interval: "week" | "month";
  /**
   * How long the credits of one payment stay valid: the period plus a short buffer, so a renewal that is a few hours
   * late does not leave a gap. A renewal replaces whatever is left.
   */
  validHours: number;
  tag?: string;
}

export const CREDIT_PACKS: readonly CreditPack[] = [
  {
    id: "starter",
    name: msg("Starter"),
    credits: 20,
    priceCents: 299,
  },
  {
    id: "creator",
    name: msg("Creator"),
    credits: 65,
    priceCents: 899,
    tag: msg("Most popular"),
  },
  {
    id: "studio",
    name: msg("Studio"),
    credits: 190,
    priceCents: 2499,
  },
];

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = [
  {
    id: "weekly",
    name: msg("Weekly"),
    credits: 35,
    priceCents: 499,
    interval: "week",
    validHours: 7 * 24 + 12,
  },
  {
    id: "monthly",
    name: msg("Monthly"),
    credits: 80,
    priceCents: 999,
    interval: "month",
    // A month is 28 to 31 days; the next renewal replaces what is left, so this only matters after a cancellation.
    validHours: 31 * 24 + 12,
    tag: msg("Best value"),
  },
];

/**
 * Uses per rolling 24 hours of the tools in tier 2 above. Kept in step with TOOLS_FREE_PER_DAY and TOOLS_BUYER_PER_DAY in
 * the backend (app/core/config.py), which is where the limit is enforced and which the account answers with.
 */
export const TOOL_ALLOWANCE = { free: 5, buyer: 50 } as const;

export function findPack(id: unknown): CreditPack | null {
  return CREDIT_PACKS.find((pack) => pack.id === id) ?? null;
}

export function findPlan(id: unknown): SubscriptionPlan | null {
  return SUBSCRIPTION_PLANS.find((plan) => plan.id === id) ?? null;
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** "$0.30" per credit, for the pricing cards. */
export function pricePerCredit(item: { priceCents: number; credits: number }): string {
  return `$${(item.priceCents / 100 / item.credits).toFixed(2)}`;
}

/** "$4.99 / week". */
export function planPriceLabel(plan: Pick<SubscriptionPlan, "priceCents" | "interval">, t: Translate = makeT("en")): string {
  return `${formatPrice(plan.priceCents)} / ${t(plan.interval === "week" ? "unit.week" : "unit.month")}`;
}

/** What the browser needs to draw a pack or a plan. */
export type ClientPack = Pick<CreditPack, "id" | "name" | "credits" | "priceCents" | "tag">;
export type ClientPlan = Pick<SubscriptionPlan, "id" | "name" | "credits" | "priceCents" | "interval" | "tag">;

export function toClientPack({ id, name, credits, priceCents, tag }: CreditPack): ClientPack {
  return { id, name, credits, priceCents, tag };
}

export function toClientPlan({ id, name, credits, priceCents, interval, tag }: SubscriptionPlan): ClientPlan {
  return { id, name, credits, priceCents, interval, tag };
}
