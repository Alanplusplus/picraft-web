import type { Metadata } from "next";

import { ProsePage, type ProseSection } from "@/components/prose-page";
import { msg, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { FILE_RETENTION_DAYS, LEGAL_ADDRESS, LEGAL_ENTITY, MODEL_DISCLOSURE, SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";
import { getTr } from "@/lib/tm";

const SECTIONS_SRC = [
  {
    heading: msg("What PiCraft is"),
    paragraphs: [
      msg(
        "{site} is a set of AI image makers, each built around a thing people actually need to produce: a photo in a trending look, a birthday invitation, a restaurant menu, a YouTube thumbnail, a sticker, a product photo for a marketplace listing. A maker is a short form instead of a blank prompt box, and it asks for the details that matter, such as names, dates, prices or what is on the sticker.",
      ),
      msg(
        "PiCraft returns finished files in the sizes and formats you will use them in: JPGs in the shape you choose, print PDFs with bleed, transparent PNGs, pure white product images, thumbnails under the upload limit.",
      ),
    ],
  },
  {
    heading: msg("Why we built it"),
    paragraphs: [
      msg(
        "General AI image tools are good at making pictures, but a picture is rarely the finished job. A wedding invitation needs a bleed and a safe area for the print shop. An Amazon main image needs a pure white background. A sticker needs a transparent edge. Most people lose more time on these details than on the design itself.",
      ),
      msg("{site} handles the details so that the first file you download is the one you can use."),
    ],
  },
  {
    heading: msg("How a maker works"),
    items: [
      msg("You fill in a form. Each field has a clear label and a limit, so the design stays readable."),
      msg(
        "PiCraft turns your answers into design instructions for an AI image model, including the rules for that kind of file, such as where text may sit so that nothing is trimmed.",
      ),
      msg("The model creates the artwork. Where needed, PiCraft removes the background, sets a pure white backdrop, adds bleed, resizes and builds the PDF."),
      msg("You download every file for that design at once, with a preview."),
    ],
  },
  {
    heading: msg("Where the sizes and rules come from"),
    paragraphs: [
      msg(
        "The specs on each maker page come from the platform or the print industry that sets them, such as YouTube, LinkedIn, Amazon KDP and Amazon seller guidance, or standard business card and paper sizes. Where an official page is available we link to it at the bottom of the maker page, and every page shows the date it was last updated.",
      ),
      msg("Platforms change their requirements from time to time. If you find a spec that is out of date, tell us and we will fix it."),
    ],
  },
  {
    heading: msg("How we use AI, and what we ask of you"),
    paragraphs: [
      msg(
        "PiCraft uses third-party AI image models to create the artwork: {models}. PiCraft is an independent product and is not made or endorsed by those companies. Every image is AI-generated and labelled that way. AI can make mistakes in text, details and small parts, so we ask you to proofread every name, date, price and phone number before you print, and to compare product and property images with the real thing.",
      ),
      msg(
        "Marketplaces and listing services have rules about edited and AI-generated images. Some MLS systems and states, for example, require you to label virtually staged photos. The maker pages explain these rules in plain language, but you remain responsible for following them.",
      ),
    ],
  },
  {
    heading: msg("Safety and photos of people"),
    paragraphs: [
      msg(
        "PiCraft is built for making things, not for faking people. There is no face swap, no undress feature and no voice cloning, and we will not add them. Before anything is generated, the text of a request is checked by Waffo Prompt Sift, and the image models apply their own safety systems to what they receive and make; a request that is blocked or declined costs you nothing. You must own the photos you upload or have permission from the people in them, and photos of children are not accepted.",
      ),
      msg(
        "Anyone can report a design or a photo of themselves, and a reported design is taken down at once while we look at it. The Acceptable Use Policy explains the rules, how fast we answer and what happens to accounts that break them.",
      ),
    ],
  },
  {
    heading: msg("Pricing and payments"),
    paragraphs: [
      msg(
        "Everyone starts with free credits. After that you can buy a credit pack (a one-time payment, credits that never expire) or subscribe weekly or monthly (renews until you cancel; the credits of each period expire with it). Waffo, our merchant of record, handles the payment, the tax and the receipt. Refunds follow Waffo's refund policy. See the pricing page for the prices and the terms for the details.",
      ),
    ],
  },
  {
    heading: msg("Privacy and data"),
    paragraphs: [
      msg(
        "You don't need an account, and we don't ask for your name. If you buy credits, our payment provider Waffo asks for your email address to send the receipt. Your files are deleted automatically after {days} days, and you can ask us to delete them sooner. Read the Privacy Policy for the details.",
      ),
    ],
  },
  {
    heading: msg("Who runs PiCraft"),
    paragraphs: [msg("{site} is operated by {operator}. Write to us at {email}, or use the Contact page.")],
  },
] as const;

type SectionSrc = { heading: string; paragraphs?: readonly string[]; items?: readonly string[] };

function buildSections(tr: ReturnType<typeof getTr>, operator: string): ProseSection[] {
  return (SECTIONS_SRC as readonly SectionSrc[]).map((section) => ({
    heading: tr(section.heading),
    paragraphs: section.paragraphs?.map((p: string) => {
      if (p.includes("{models}")) return tr(p, { models: MODEL_DISCLOSURE });
      if (p.includes("{days}")) return tr(p, { days: FILE_RETENTION_DAYS });
      if (p.includes("{site}") && p.includes("{operator}")) return tr(p, { site: SITE_NAME, operator, email: SUPPORT_EMAIL });
      if (p.includes("{site}")) return tr(p, { site: SITE_NAME });
      return tr(p);
    }),
    items: section.items?.map((item: string) => tr(item)),
  }));
}

export function aboutMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    absoluteTitle: tr("About PiCraft – How It Works & Where Specs Come From"),
    description: tr(
      "{site} turns a short form into finished, correctly sized files: invitations, menus, cards, thumbnails and stickers. See how it works and where specs come from.",
      { site: SITE_NAME },
    ),
    path: "/about",
    locale,
  });
}

export function AboutView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const operator = LEGAL_ENTITY
    ? `${LEGAL_ENTITY}${LEGAL_ADDRESS ? `, ${LEGAL_ADDRESS}` : ""}`
    : `${SITE_NAME} (picraft.ai)`;

  return (
    <ProsePage
      locale={locale}
      title={tr("About PiCraft")}
      intro={[
        tr(
          "{site} is a set of AI image tools: describe an image or upload a photo, or use a maker built for one job, and download a finished file at the right size.",
          { site: SITE_NAME },
        ),
      ]}
      sections={buildSections(tr, operator)}
      numbered={false}
      showUpdated={false}
    />
  );
}