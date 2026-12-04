import Link from "next/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { RichText } from "@/components/rich-text";
import { SiteImage } from "@/components/site-image";
import { UploadNotice } from "@/components/upload-notice";
import hub from "@/data/hubs/ai-photoshoot.json";
import { getExamples, getScene, isIndexable } from "@/lib/scenes";
import { articleLd, breadcrumbLd, collectionLd, faqLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/site";
import { getStyleFile, isStyleIndexable, styleLabel, stylePath } from "@/lib/styles";

const PATH = "/ai-photoshoot";

export const metadata = pageMetadata({ absoluteTitle: hub.seo.title, description: hub.seo.description, path: PATH });

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "AI photoshoot", path: PATH },
];

interface HubItem {
  scene: string;
  style?: string;
  before?: string;
  example?: number;
  note: string;
}

interface Card {
  href: string;
  label: string;
  note: string;
  before: { src: string; alt: string };
  after: { src: string; alt: string };
}

/** One card per item whose page is live and whose before-and-after pair exists, so the hub never links to a hidden page. */
function resolveItem(item: HubItem): Card | null {
  const scene = getScene(item.scene);
  if (!scene || !isIndexable(scene)) return null;
  const examples = getExamples(item.scene);

  if (item.style) {
    const styleFile = getStyleFile(item.scene);
    const style = styleFile?.styles.find((entry) => entry.value === item.style);
    const matching = examples.filter((example) => example.style === item.style && example.before);
    const example = matching.find((candidate) => candidate.before?.includes(`_before_${item.before}_`)) ?? matching[0];
    if (!example?.before) return null;

    if (styleFile && style) {
      if (!isStyleIndexable(styleFile, style)) return null;
      return {
        href: stylePath(item.scene, style),
        label: styleLabel(scene, styleFile, style),
        note: item.note,
        before: { src: example.before, alt: example.beforeAlt ?? "The original photo" },
        after: { src: example.url, alt: example.alt },
      };
    }
    // A maker without look pages: the card links to the maker and is named after the option.
    const field = scene.fields.find((entry) => entry.type === "select" && entry.key === "style");
    const label = field?.options?.find((option) => option.value === item.style)?.label ?? scene.name;
    return {
      href: `/create/${scene.slug}`,
      label,
      note: item.note,
      before: { src: example.before, alt: example.beforeAlt ?? "The original photo" },
      after: { src: example.url, alt: example.alt },
    };
  }

  const example = item.example === undefined ? undefined : examples[item.example];
  if (!example?.before) return null;
  return {
    href: `/create/${scene.slug}`,
    label: scene.name,
    note: item.note,
    before: { src: example.before, alt: example.beforeAlt ?? "The original photo" },
    after: { src: example.url, alt: example.alt },
  };
}

function BeforeAfter({ card }: { card: Card }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {[
        { image: card.before, tag: "Before" },
        { image: card.after, tag: "After" },
      ].map(({ image, tag }) => (
        <div key={tag} className="relative aspect-[3/4] overflow-hidden rounded-lg border border-ink-200 bg-ink-100">
          <SiteImage src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 12vw, (min-width: 640px) 22vw, 42vw" className="object-cover" />
          <span className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-700">
            {tag}
          </span>
        </div>
      ))}
    </div>
  );
}

const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

export default function AiPhotoshootPage() {
  const groups = hub.groups
    .map((group) => ({ ...group, cards: (group.items as HubItem[]).flatMap((item) => resolveItem(item) ?? []) }))
    .filter((group) => group.cards.length > 0);
  const allCards = groups.flatMap((group) => group.cards);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(CRUMBS),
          articleLd({
            headline: hub.seo.h1,
            description: hub.seo.description,
            path: PATH,
            published: hub.published,
            updated: hub.updated,
          }),
          collectionLd({
            name: "AI photoshoot looks",
            description: hub.seo.description,
            path: PATH,
            items: allCards.map((card) => ({ name: card.label, path: card.href })),
          }),
          faqLd(hub.faq),
        ]}
      />
      <Breadcrumb crumbs={CRUMBS} />

      <h1 className="mt-6 max-w-3xl text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{hub.seo.h1}</h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-700">{hub.definition}</p>
      <p className="mt-2 text-sm text-ink-500">Last updated {formatDate(hub.updated)}</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link href="/create/photo-trend-maker" className="btn-primary">
          Start a photoshoot
        </Link>
        <Link href="/categories/photo-trends" className="text-sm font-medium text-brand-700 hover:underline">
          All photo trend looks →
        </Link>
      </div>
      <div className="max-w-xl">
        <UploadNotice />
      </div>

      <div className="mt-12 space-y-14">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`g-${group.id}`}>
            <h2 id={`g-${group.id}`} className={H2}>
              {group.heading}
            </h2>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-700">{group.intro}</p>
            <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {group.cards.map((card) => (
                <li key={`${group.id}-${card.href}-${card.after.src}`}>
                  <Link href={card.href} className="group block">
                    <BeforeAfter card={card} />
                    <p className="mt-3 font-semibold text-ink-950 group-hover:text-brand-700">{card.label}</p>
                  </Link>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">{card.note}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-16 max-w-3xl" aria-labelledby="how">
        <h2 id="how" className={H2}>
          How an AI photoshoot works here
        </h2>
        <p className="mt-3 text-base leading-relaxed text-ink-700">
          Every look is one photo in and one picture out. There is no prompt to write, and the instructions behind each
          look tell the AI to keep the subject recognizable.
        </p>
        <ol className="mt-5 list-decimal space-y-3 pl-5 text-base leading-relaxed text-ink-700">
          {hub.steps.map((step) => (
            <li key={step.title}>
              <span className="font-semibold text-ink-900">{step.title}.</span> {step.description}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 max-w-3xl" aria-labelledby="limits">
        <h2 id="limits" className={H2}>
          What an AI photoshoot can&apos;t do
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-700">
          {hub.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>

      <section className="mt-16 max-w-3xl" aria-labelledby="more">
        <h2 id="more" className={H2}>
          More you can do with one photo
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-700">
          <li>
            <RichText text="Try a new haircut or hair color on your own photo with the [Hairstyle Try-On Maker](/create/hairstyle-try-on-maker)." />
          </li>
          <li>
            <RichText text="Redraw a photo as a pencil sketch, charcoal drawing or ink line art with the [Photo to Sketch Maker](/create/photo-to-sketch-maker)." />
          </li>
          <li>
            <RichText text="Put your portrait in the middle of a board of your own goals with the [Vision Board Maker](/create/vision-board-maker)." />
          </li>
          <li>
            <RichText text="Cut out the background or enlarge a picture with the free [image tools](/tools)." />
          </li>
          <li>
            <RichText text="See which looks people are posting right now in [AI photo trends right now](/blog/ai-photo-trends-right-now)." />
          </li>
        </ul>
      </section>

      <section className="mt-16 max-w-3xl pb-4" aria-labelledby="faq">
        <h2 id="faq" className={H2}>
          AI photoshoot questions
        </h2>
        <FaqList items={hub.faq} />
      </section>
    </div>
  );
}
