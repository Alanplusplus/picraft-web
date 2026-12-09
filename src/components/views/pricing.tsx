import type { Metadata } from "next";

import Link from "@/components/link";

import { FaqList } from "@/components/faq-list";
import { PurchasePanel } from "@/components/purchase-panel";
import { localizePath, makeT, msg, type Locale } from "@/lib/i18n";
import { CREDIT_PACKS, formatPrice, SUBSCRIPTION_PLANS, planPriceLabel, TOOL_ALLOWANCE } from "@/lib/pricing";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";
import { getTr } from "@/lib/tm";

const INCLUDED = [
  msg("Every maker: photo trends, invitations, thumbnails, stickers, product photos and more"),
  msg("Artwork from Nano Banana 2.1 by Google and GPT Image 2.6 by OpenAI, with the model chosen for each maker"),
  msg("Finished files at the right size: JPG, transparent PNG and print PDF, ready to download"),
  msg("Files kept for 90 days in My files, with a link back to every design"),
  msg("Automatic refund of the credits when a generation fails or the AI model declines it"),
] as const;

const PERKS = [
  { title: msg("No watermark"), text: msg("Any purchase removes it from every design, the old ones too.") },
  { title: msg("Failed? Refunded"), text: msg("The credits come back by themselves if a generation fails.") },
  { title: msg("Packs never expire"), text: msg("Subscription credits last for the period you paid for.") },
] as const;

const COSTS: readonly [string, string][] = [[msg("A design from a maker"), msg("1 credit")]];

const TOOLS: readonly [string, string][] = [
  [
    msg("Enhance, enlarge 2× or 4×, and remove the background"),
    msg("{free} a day free, {buyer} a day with credits or a plan"),
  ],
  [msg("Crop, rotate, resize, adjust and convert in the free editor"), msg("Free, no limit")],
];

const FAQ_SRC = [
  {
    q: msg("Do designs made with free credits have a watermark?"),
    a: msg(
      "Yes. A design from a maker that you make before buying anything carries a tiled picraft.ai watermark, on the picture and in every file you download. As soon as you have bought a credit pack or a subscription, the same design comes without it, and so does every design you make from then on. If a payment is refunded, designs made before it show the watermark again. The free tools (remove background, enlarge, enhance, the free editor and the others under Free tools) never add one.",
    ),
  },
  {
    q: msg("What does a credit buy?"),
    a: msg(
      "One credit makes one design with any of the makers (a sticker, a thumbnail, an invitation, a product photo), with every file of that design: the JPG, the print PDF or the transparent PNG that the maker returns. The cost is always shown on the button before you create anything. The tools under a finished picture do not use credits, see the next question.",
    ),
  },
  {
    q: msg("Do the picture tools use credits?"),
    a: msg(
      "No. Under every finished picture you can enhance it (sharpen and clean it up), enlarge it 2× or 4×, or remove its background without spending a credit. Everybody can do {free} of these a day for free, and an account that has bought a credit pack or a subscription can do {buyer} a day. The count covers the last 24 hours, and one that fails does not count. The free editor in your browser (crop, rotate, resize, adjust, convert) has no limit at all.",
    ),
  },
  {
    q: msg("Packs or a subscription: which should I pick?"),
    a: msg(
      "A pack is a single payment and its credits stay on your account until you use them, which suits occasional use. A subscription tops up your credits every week or month on its own, which suits steady work: a launch week, a campaign, a shop with new listings all the time. Its credits only last for the period you paid for: whatever is left at the end is gone, and the next period starts again from the full amount.",
    ),
  },
  {
    q: msg("Do credits expire?"),
    a: msg(
      "Credits from a pack never expire. Credits from a subscription are valid for the period you paid for: they do not roll over, the next payment replaces what is left, and when the subscription ends the rest expire. You always use subscription credits first, so the credits that never expire are kept for later.",
    ),
  },
  {
    q: msg("How does the subscription renew, and how do I cancel it?"),
    a: msg(
      "The Weekly plan renews every week and the Monthly plan every month, at the same price, until you cancel. Cancel in one click with Manage subscription (it appears above once you have a plan, and opens Waffo's customer portal, where you can also change your card and see receipts). The cancellation takes effect at the end of the period you have paid for: you keep its credits until then and nothing more is charged. If you can't get in, email {email} and we'll cancel it for you.",
    ),
  },
  {
    q: msg("What if a generation fails?"),
    a: msg("The credits come back automatically and the screen tells you why it failed, so you can change the wording or the photo and try again."),
  },
  {
    q: msg("Can I get a refund?"),
    a: msg(
      "Refunds follow the refund policy of Waffo, our merchant of record. To ask for one, use Waffo's customer portal, or email {email} from the address you used at checkout with the order number from your receipt. An approved refund goes back to the original payment method (card refunds usually arrive within 3 to 10 business days), and the credits of that payment that you haven't used are taken off your balance. A refund doesn't cancel a subscription by itself, so cancel it too if you don't want it to renew.",
    ),
  },
  {
    q: msg("Who handles the payment?"),
    a: msg(
      "Waffo, our merchant of record. You pay on their secure page with a card or a local payment method, they collect sales tax or VAT where it applies and send your receipt. Your card details never reach PiCraft.",
    ),
  },
  {
    q: msg("I bought credits on another device. Can I get them back?"),
    a: msg(
      "Yes. Credits and subscriptions belong to the browser that bought them. Email {email} from the address you used at checkout and we'll restore them. Where the \"Restore them by email\" option is shown above, you can also get a link by yourself that works for 30 minutes.",
    ),
  },
  {
    q: msg("What am I not allowed to make?"),
    a: msg(
      "Nothing sexual or nude, nothing violent or hateful, nothing that sexualises or endangers a child, no photos of children, no face swaps or fakes of real people, and nothing that infringes someone else's rights. Requests are checked before anything is made, and a blocked or declined request costs nothing. The Acceptable Use Policy lists the rules.",
    ),
  },
  {
    q: msg("Can I use the images commercially?"),
    a: msg("Generally yes. The Terms of Service explain what you can do with the files and what you are responsible for checking."),
  },
] as const;

export function pricingMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    title: tr("Pricing – Buy AI Image Credits"),
    description: tr(
      "{site} credits from {price} for {credits} designs: packs that never expire, or a weekly or monthly plan you can cancel any time. A failed generation is refunded automatically.",
      {
        site: SITE_NAME,
        price: formatPrice(CREDIT_PACKS[0].priceCents),
        credits: CREDIT_PACKS[0].credits,
      },
    ),
    path: "/pricing",
    locale,
  });
}

export function PricingView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const t = makeT(locale);

  const faq = FAQ_SRC.map((item) => ({
    q: tr(item.q),
    a:
      item.a.includes("{free}") && item.a.includes("{buyer}")
        ? tr(item.a, { free: TOOL_ALLOWANCE.free, buyer: TOOL_ALLOWANCE.buyer })
        : item.a.includes("{email}")
          ? tr(item.a, { email: SUPPORT_EMAIL })
          : tr(item.a),
  }));

  const planList = SUBSCRIPTION_PLANS.map((plan) => `${tr(plan.name)} ${planPriceLabel(plan, t)}`).join(", ");

  return (
    <div className="mx-auto max-w-4xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">{tr("Pricing")}</h1>
      <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-700">
        {tr("Start with free credits, no account needed. Buy a pack or a plan when you want more, and the watermark goes.")}
      </p>

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {PERKS.map((perk, index) => (
          <li
            key={perk.title}
            className={`flex items-start gap-2.5 rounded-xl border p-3 ${
              index === 0 ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-ink-200 bg-white text-ink-900"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="mt-0.5 shrink-0">
              <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-sm">
              <strong className="block font-semibold">{tr(perk.title)}</strong>
              <span className={index === 0 ? "text-emerald-800" : "text-ink-600"}>{tr(perk.text)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <PurchasePanel returnPath={localizePath("/pricing", locale)} source="pricing" perk={false} />
      </div>

      <section className="mt-14 grid gap-8 sm:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">{tr("Included with every credit")}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-700">
            {INCLUDED.map((item) => (
              <li key={item}>{tr(item)}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-semibold text-ink-950">{tr("What a credit buys")}</h2>
          <dl className="mt-3 divide-y divide-ink-100 rounded-lg border border-ink-200 text-sm">
            {COSTS.map(([what, cost]) => (
              <div key={what} className="flex justify-between gap-4 px-3 py-2">
                <dt className="text-ink-700">{tr(what)}</dt>
                <dd className="shrink-0 font-medium text-ink-950">{tr(cost)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-500">{tr("The cost is always shown on the button before you create anything.")}</p>
          <h2 className="mt-8 text-xl font-semibold text-ink-950">{tr("Tools that cost no credits")}</h2>
          <dl className="mt-3 divide-y divide-ink-100 rounded-lg border border-ink-200 text-sm">
            {TOOLS.map(([what, limit]) => (
              <div key={what} className="flex justify-between gap-4 px-3 py-2">
                <dt className="text-ink-700">{tr(what)}</dt>
                <dd className="max-w-[45%] shrink-0 text-right font-medium text-ink-950">
                  {limit.includes("{free}")
                    ? tr(limit, { free: TOOL_ALLOWANCE.free, buyer: TOOL_ALLOWANCE.buyer })
                    : tr(limit)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mt-10 rounded-2xl bg-ink-50 p-5 text-sm leading-relaxed text-ink-700">
        <h2 className="text-base font-semibold text-ink-950">{tr("Billing at a glance")}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>{tr("Credit packs: a single payment, charged once. No billing cycle, no renewal, and the credits never expire.")}</li>
          <li>
            {tr("Subscriptions:")} {planList}. {tr("They renew automatically at the end of each period, at the same price, until you cancel. Cancel at any time with Manage subscription: it ends at the close of the period you paid for.")}
          </li>
          <li>{tr("Subscription credits: valid for the period you paid for, not carried over, and used before pack credits.")}</li>
          <li>{tr("Payment: by Waffo, our merchant of record, with a card or a local payment method. Tax is added where it applies.")}</li>
          <li>
            {tr("Refunds: they follow Waffo's refund policy. Ask in Waffo's customer portal or by email to {email}. See the ", { email: SUPPORT_EMAIL })}
            <Link href="/terms#purchases" className="underline">
              {tr("terms of purchase")}
            </Link>
            .
          </li>
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold text-ink-950">{tr("Questions")}</h2>
        <FaqList items={faq} />
        <p className="mt-6 text-sm text-ink-700">
          {tr("More in the")}{" "}
          <Link href="/terms#purchases" className="underline">
            {tr("terms of purchase")}
          </Link>{" "}
          {tr(", the")}{" "}
          <Link href="/aup" className="underline">
            {tr("acceptable use policy")}
          </Link>{" "}
          {tr("and the")}{" "}
          <Link href="/privacy" className="underline">
            {tr("privacy policy")}
          </Link>
          {tr(", or write to {email}.", { email: SUPPORT_EMAIL })}
        </p>
      </section>
    </div>
  );
}