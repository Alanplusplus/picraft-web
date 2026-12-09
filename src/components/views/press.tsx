import type { Metadata } from "next";
import Image from "next/image";

import { ProsePage, type ProseSection } from "@/components/prose-page";
import { msg, type Locale } from "@/lib/i18n";
import { getGuides, isGuideIndexable } from "@/lib/guides";
import { getScenes, isIndexable } from "@/lib/scenes";
import { pageMetadata } from "@/lib/seo";
import { FILE_RETENTION_DAYS, SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";
import { getTools, isToolIndexable } from "@/lib/tools";
import { getTr } from "@/lib/tm";

const BOX = "mt-3 select-all rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm leading-relaxed text-ink-900";

const EXTRA_SECTIONS = [
  {
    heading: msg("Key facts"),
    items: [
      msg("How it works: a short form or a photo for each maker; the artwork comes from third-party AI image models"),
      msg("Pricing: new visitors get a few free credits and each design uses one credit. More credits come as credit packs (one payment, never expire) or as a weekly or monthly subscription"),
      msg("Account: none needed. Credits and file history are tied to the browser"),
      msg("Files: kept for {days} days, then deleted automatically"),
      msg("Use of the files: personal and commercial use is allowed (see the Terms)"),
      msg("Contact: {email}"),
    ],
  },
  {
    heading: msg("How to write the name"),
    paragraphs: [
      msg(
        "Please write {site} with a capital P and a capital C, and link to https://www.picraft.ai. Other products have similar names, so adding picraft.ai in brackets the first time you mention it avoids a mix-up.",
      ),
    ],
  },
  {
    heading: msg("About the examples"),
    paragraphs: [
      msg(
        "The example designs on the site are made with the PiCraft makers. Names, venues and brands in them are made up, and the people and pets in the photo trend examples are AI-generated, not real. If you publish an example, please say that it is AI-generated.",
      ),
    ],
  },
] as const;

type SectionSrc = { heading: string; paragraphs?: readonly string[]; items?: readonly string[] };

function buildExtraSections(
  tr: ReturnType<typeof getTr>,
  makers: number,
  sizeGuides: number,
  tools: number,
): ProseSection[] {
  const whatItIs =
    tools === 1
      ? tr("What it is: {makers} AI image makers, {sizeGuides} size guides and {tools} free tool", {
          makers,
          sizeGuides,
          tools,
        })
      : tr("What it is: {makers} AI image makers, {sizeGuides} size guides and {tools} free tools", {
          makers,
          sizeGuides,
          tools,
        });

  return (EXTRA_SECTIONS as readonly SectionSrc[]).map((section, sectionIndex) => ({
    heading: tr(section.heading),
    paragraphs: section.paragraphs?.map((p: string) => tr(p, { site: SITE_NAME })),
    items:
      sectionIndex === 0
        ? [
            tr("Name: {site}. Website: https://www.picraft.ai", { site: SITE_NAME }),
            tr("Launched: 2026"),
            whatItIs,
            ...(section.items?.map((item: string) => {
              if (item.includes("{days}")) return tr(item, { days: FILE_RETENTION_DAYS });
              if (item.includes("{email}")) return tr(item, { email: SUPPORT_EMAIL });
              return tr(item);
            }) ?? []),
          ]
        : section.items?.map((item: string) => tr(item)),
  }));
}

export function pressMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    absoluteTitle: tr("Press Kit: PiCraft Facts, Boilerplate & Logos"),
    description: tr(
      "PiCraft press kit: short descriptions to copy, key facts, how to write the name, logo downloads and a contact address for journalists, bloggers and directories.",
    ),
    path: "/press",
    locale,
  });
}

export function PressView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const makers = getScenes().filter(isIndexable).length;
  const sizeGuides = getGuides("size").filter(isGuideIndexable).length;
  const tools = getTools().filter(isToolIndexable).length;

  const oneLine = tr(
    "{site} (picraft.ai) is a set of AI image makers for photo trends, invitations, menus, business cards, YouTube thumbnails, stickers and marketplace product photos, each returning finished, correctly sized files.",
    { site: SITE_NAME },
  );
  const short = tr(
    "{site} (picraft.ai) is an AI image site made of makers, one for each design job that comes with a spec. Each maker replaces the blank prompt box with a short form for the details that matter and return print PDFs with bleed, transparent PNGs, pure white product images or thumbnails under the upload limit. New visitors get free credits and need no account.",
    { site: SITE_NAME },
  );
  const long = [
    tr(
      "{site} (picraft.ai) is an AI image site with {makers} makers, each for a design job that comes with a spec. Each maker is a short form instead of a prompt box: you enter the names, dates, prices or product details that matter, and {site} returns finished files in the sizes and formats you will use them in. Examples are print-ready PDFs with bleed for invitations, menus, flyers and business cards, YouTube thumbnails and LinkedIn banners at the exact upload size, book covers, transparent PNGs for stickers and print-on-demand shirts, and pure white marketplace product photos.",
      { site: SITE_NAME, makers },
    ),
    tr(
      "{site} uses third-party AI image models for the artwork and handles the rest: background removal, bleed, resizing and PDF export. The site also publishes size guides that link the official requirement behind every number, a free image size checker that runs in the browser, and free picture tools that remove a background, enlarge or enhance a picture you upload. New visitors get free credits and do not need an account.",
      { site: SITE_NAME },
    ),
  ];

  const sections = buildExtraSections(tr, makers, sizeGuides, tools);

  return (
    <ProsePage
      locale={locale}
      title={tr("PiCraft press kit")}
      intro={[
        tr(
          "Facts, short descriptions and logos for anyone writing about {site}: journalists, bloggers, newsletter authors and directory editors. Click a description to select it, then copy it.",
          { site: SITE_NAME },
        ),
        tr("If you need something that is not here, such as a screenshot of a specific maker or a larger logo, write to {email}.", {
          email: SUPPORT_EMAIL,
        }),
      ]}
      sections={[]}
      numbered={false}
      showUpdated={false}
    >
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink-950">{tr("Descriptions to copy")}</h2>
        <h3 className="mt-4 text-sm font-semibold text-ink-900">{tr("One sentence")}</h3>
        <p className={BOX}>{oneLine}</p>
        <h3 className="mt-6 text-sm font-semibold text-ink-900">{tr("Short (about 60 words)")}</h3>
        <p className={BOX}>{short}</p>
        <h3 className="mt-6 text-sm font-semibold text-ink-900">{tr("Long (about 160 words)")}</h3>
        <div className={BOX}>
          {long.map((paragraph, index) => (
            <p key={paragraph} className={index > 0 ? "mt-3" : ""}>
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      {sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-lg font-semibold text-ink-950">{section.heading}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-sm leading-relaxed text-ink-700">
              {paragraph}
            </p>
          ))}
          {section.items && (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-700">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink-950">{tr("Logos")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-700">
          {tr("Both files are PNGs with a transparent background. Please use them as they are, without changing the colors or the proportions.")}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-ink-200 p-4">
            <div className="flex h-28 items-center justify-center rounded-lg bg-ink-50">
              <Image src="/images/logo-128.png" alt={tr("PiCraft logo")} width={64} height={64} />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-900">{tr("Logo, 128×128 px")}</p>
            <a
              href="/images/logo-128.png"
              download="picraft-logo-128.png"
              className="mt-1 inline-block text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
            >
              {tr("Download PNG")}
            </a>
          </div>
          <div className="rounded-xl border border-ink-200 p-4">
            <div className="flex h-28 items-center justify-center rounded-lg bg-ink-50">
              <Image src="/images/wordmark-2x.png" alt={tr("PiCraft wordmark")} width={243} height={56} />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-900">{tr("Wordmark, 486×112 px")}</p>
            <a
              href="/images/wordmark-2x.png"
              download="picraft-wordmark-486.png"
              className="mt-1 inline-block text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
            >
              {tr("Download PNG")}
            </a>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink-950">{tr("Contact")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-700">
          {tr("Write to")}{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-brand-700 underline underline-offset-2">
            {SUPPORT_EMAIL}
          </a>
          . {tr("Use the same address to report a spec that is out of date.")}
        </p>
      </section>
    </ProsePage>
  );
}