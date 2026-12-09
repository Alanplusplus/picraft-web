import type { Metadata } from "next";
import Link from "@/components/link";

import { ToolPills, ToolStrip } from "@/components/free-tools";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { SceneCard } from "@/components/scene-card";
import { SiteImage } from "@/components/site-image";
import { TrackedLink } from "@/components/tracked-link";
import { isGuideIndexable } from "@/lib/guides";
import { homePath, msg, type Locale } from "@/lib/i18n";
import {
  getLocalizedGuides,
  getLocalizedScene,
  getLocalizedScenes,
  getLocalizedStyleFile,
  localizedStyleExamples,
  localizedStylePath,
} from "@/lib/localized";
import { pageMetadata } from "@/lib/seo";
import { getStyleFile, isStyleIndexable, styleLabel } from "@/lib/styles";
import { getTr } from "@/lib/tm";
import {
  absoluteUrl,
  CATEGORIES,
  categoryPath,
  FILE_RETENTION_DAYS,
  SITE_NAME,
  SITE_URL,
  SOCIAL_PROFILES,
  SUPPORT_EMAIL,
  TAGLINE,
  type CategoryId,
} from "@/lib/site";

export function homeMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  // The same texts as DEFAULT_TITLE and DEFAULT_DESCRIPTION (lib/seo.ts), written out so that they are found and translated.
  return pageMetadata({
    absoluteTitle: tr("PiCraft – AI Image Generator for Photos, Invites & Stickers"),
    description: tr(
      "Ready-made AI makers for photo trends, invitations, YouTube thumbnails, stickers, product photos and more, each with the right size and file format. Free to try, no account needed.",
    ),
    path: "/",
    locale,
    ownShareImage: locale === "en",
  });
}

const STEPS = [
  { title: msg("Choose what you need"), body: msg("A maker for one job: a sticker, an invitation, a thumbnail, a photo look.") },
  { title: msg("Answer a few plain questions"), body: msg("Names, dates, prices or the idea. Add a photo if the tool uses one.") },
  { title: msg("Download files that are ready to use"), body: msg("A print PDF, a web image or a transparent PNG, whichever the job needs.") },
];

const PROMISES = [
  { icon: "📐", title: msg("The exact size, every time"), body: msg("1280×720 thumbnails, 5×7 in invitations with bleed, 3.5×2 in business cards.") },
  { icon: "📁", title: msg("Files you can use right away"), body: msg("Print PDFs with bleed, transparent PNGs, pure-white product shots.") },
  { icon: "✨", title: msg("Prompts are optional"), body: msg("Makers ask plain questions and write the design instructions for you.") },
  { icon: "🔎", title: msg("Specs with sources"), body: msg("Maker pages link to the official rules, such as YouTube, LinkedIn and Amazon KDP.") },
];

const FAQ = [
  {
    q: msg("Is PiCraft free?"),
    a: msg(
      "You can try it free: new visitors get a few free credits, and each design uses one. Designs made with free credits carry a small picraft.ai watermark, which goes away once you buy credits. You can buy a credit pack (a one-time payment, and the credits never expire) or subscribe weekly or monthly and cancel at any time.",
    ),
  },
  {
    q: msg("Do I need to create an account?"),
    a: msg(
      "No. Your credits and your file history are tied to the browser you use, and we don't ask for your name. If you buy credits, our payment provider asks for an email address for the receipt, which you can use later to restore your credits on another device.",
    ),
  },
  {
    q: msg("Can I write my own prompt?"),
    a: msg(
      "Not in the makers. They ask plain questions about the job and write the design instructions for you, which is what keeps the size, the spelling and the file format right. PiCraft no longer has an open prompt box or a general text to image page; it is built around jobs that come with a spec, such as print PDFs with bleed or pure-white product images.",
    ),
  },
  {
    q: msg("Can I use the files commercially?"),
    a: msg("Yes, for personal and commercial projects, as long as your input doesn't infringe anyone else's rights. Check trademarks before you sell or publish a design."),
  },
  {
    q: msg("Can I use photos of other people?"),
    a: msg(
      "Only with their permission, and never photos of children. PiCraft is not a face-swap tool: swapping faces, undressing someone or imitating a real person is not allowed, and every request is checked before anything is made. The Acceptable Use Policy has the details.",
    ),
  },
  {
    q: msg("Will the text on my design be spelled correctly?"),
    a: msg(
      "PiCraft tells the AI to spell your text exactly, but AI can still make mistakes. Read every name, date, price and phone number before you print or publish, and generate again if something is off.",
    ),
  },
  {
    q: msg("How long does a design take?"),
    a: msg("Usually 30–90 seconds. Every file for that design, such as the print PDF and the share image, is ready at the same time."),
  },
  {
    q: msg("How long are my files kept?"),
    a: msg(
      "Generated files are deleted automatically after {days} days, so download the ones you want to keep. You can ask us to delete them sooner by emailing support.",
    ),
  },
  {
    q: msg("What happens to the photos I upload?"),
    a: msg("Your photos are sent to our AI provider to create the design and are not shown to other visitors. The Privacy Policy lists the providers we use and how long data is kept."),
  },
  {
    q: msg("What if the result isn't right?"),
    a: msg("Generate again. Each attempt is a new design and uses one credit. If a generation fails, the credit is returned automatically."),
  },
];

/** Specific jobs to start from, shown under the hero buttons: most visitors know the job, not the tool. */
const HERO_JOBS = [
  { label: msg("Make a sticker"), href: "/create/sticker-maker" },
  { label: msg("YouTube thumbnail"), href: "/create/youtube-thumbnail-maker" },
  { label: msg("Birthday invitation"), href: "/create/birthday-invitation-maker" },
  { label: msg("Book cover"), href: "/create/book-cover-maker" },
];

/** Six real results: beside the hero text on a desktop, in a row under it on a phone. Portraits first, since they read well at a small size. */
const HERO_COVERS = [
  { src: "/examples/photo-trend-maker_collectible_figure_box_0_1792339400000.webp", name: msg("Collectible Figure Box"), maker: "photo-trend-maker" },
  { src: "/examples/photo-trend-maker_snow_globe_0_1792077818845.webp", name: msg("Snow Globe"), maker: "photo-trend-maker" },
  { src: "/examples/photo-trend-maker_chibi_character_0_1795573483000.webp", name: msg("Chibi Character"), maker: "photo-trend-maker" },
  { src: "/examples/book-cover-maker_1791295680098_4.webp", name: msg("Book Cover"), maker: "book-cover-maker" },
  { src: "/examples/photo-trend-maker_arcade_16bit_0_1791953427614.webp", name: msg("16-bit Arcade Fighter"), maker: "photo-trend-maker" },
  { src: "/examples/sticker-maker_1791294964364_3.webp", name: msg("Sticker Maker"), maker: "sticker-maker", contain: true },
];

/** Cards for the "Trending photo looks" strip: one per look whose page is live, so the strip never links to a hidden page. */
function trendCards(locale: Locale) {
  const scene = getLocalizedScene("photo-trend-maker", locale);
  const file = getLocalizedStyleFile("photo-trend-maker", locale);
  const englishFile = getStyleFile("photo-trend-maker");
  if (!scene || !file || !englishFile) return [];
  return file.styles
    .filter((style) => {
      const englishStyle = englishFile.styles.find((entry) => entry.value === style.value);
      return englishStyle && isStyleIndexable(englishFile, englishStyle);
    })
    .flatMap((style) => {
      const cover = localizedStyleExamples("photo-trend-maker", style, locale)[0];
      return cover ? [{ href: localizedStylePath(scene.slug, style, locale), label: styleLabel(scene, file, style), cover }] : [];
    });
}

function scenesInCategory(categoryId: CategoryId, locale: Locale) {
  return getLocalizedScenes(locale).filter((scene) => scene.category === categoryId);
}

function CategorySection({ category, locale }: { category: (typeof CATEGORIES)[number]; locale: Locale }) {
  const tr = getTr(locale);
  return (
    <section className="mt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
            <Link href={categoryPath(category.id)} className="hover:text-brand-700">
              {tr(category.name)}
            </Link>
          </h2>
        </div>
        <Link
          href={categoryPath(category.id)}
          className="hidden shrink-0 text-sm font-medium text-brand-700 hover:underline sm:block"
        >
          {tr("About these makers →")}
        </Link>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {scenesInCategory(category.id, locale).map((scene) => (
          <SceneCard key={scene.slug} scene={scene} />
        ))}
      </div>
    </section>
  );
}

export function HomeView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const resourceGuides = [
    ...getLocalizedGuides("size", locale).filter(isGuideIndexable).slice(0, 3),
    ...getLocalizedGuides("blog", locale).filter(isGuideIndexable).slice(0, 3),
  ];
  const trends = trendCards(locale);
  const trendCategory = CATEGORIES.find((category) => category.id === "trends");
  // With no live look pages yet, the plain category section stands in for the strip.
  const categories = CATEGORIES.filter((category) => category.id !== "trends" || trends.length === 0);
  const home = homePath(locale);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: SITE_NAME,
            url: absoluteUrl(home),
            logo: absoluteUrl("/images/logo-128.png"),
            email: SUPPORT_EMAIL,
            ...(SOCIAL_PROFILES.length > 0 ? { sameAs: SOCIAL_PROFILES.map((profile) => profile.url) } : {}),
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: SITE_NAME,
            alternateName: "PiCraft.ai",
            url: absoluteUrl(home),
            publisher: { "@id": `${SITE_URL}/#organization` },
          },
        ]}
      />

      <section className="relative overflow-hidden border-b border-ink-200 hero-glow">
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-7 sm:px-6 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="hidden items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-700 shadow-sm sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden />
                {tr(TAGLINE)}
              </p>
              <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-ink-950 sm:mt-5 sm:text-5xl lg:text-6xl lg:leading-[1.05]">
                {tr("AI image tools for the jobs ")}
                <span className="text-brand-600">{tr("you actually have.")}</span>
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-snug text-ink-700 sm:mt-6 sm:text-lg sm:leading-relaxed">
                {tr("Invitations, thumbnails, stickers and photo trends at the right size, ready to print or post.")}
              </p>

              {/* A phone has no room beside the text, so the results go in a row under it, and they open their maker. */}
              <ul className="-mx-4 mt-5 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 lg:hidden">
                {HERO_COVERS.map((item) => (
                  <li key={item.src} className="shrink-0 snap-start">
                    <TrackedLink
                      href={`/create/${item.maker}`}
                      event="cta_click"
                      eventParams={{ location: "home_hero_cover", target: item.maker }}
                      aria-label={tr(item.name)}
                      className="block overflow-hidden rounded-xl bg-white p-0.5 shadow-soft ring-1 ring-ink-200"
                    >
                      <SiteImage
                        src={item.src}
                        alt={tr(item.name)}
                        width={300}
                        height={450}
                        sizes="120px"
                        className={`aspect-[2/3] w-[112px] rounded-[10px] ${item.contain ? "bg-white object-contain" : "object-cover"}`}
                      />
                    </TrackedLink>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex flex-wrap gap-3 sm:mt-8">
                <TrackedLink
                  href="/create"
                  event="cta_click"
                  eventParams={{ location: "home_hero", target: "all_makers" }}
                  className="btn-primary"
                >
                  {tr("Browse all makers")}
                </TrackedLink>
              </div>
              <div className="mt-5 sm:mt-6">
                <p className="text-sm text-ink-500">{tr("Free to try, no sign-up. Or start from a job:")}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {HERO_JOBS.map((job) => (
                    <li key={job.href}>
                      <TrackedLink
                        href={job.href}
                        event="cta_click"
                        eventParams={{ location: "home_hero_job", target: job.href.replace("/create/", "") }}
                        className="inline-block rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-sm font-medium text-ink-900 shadow-sm transition hover:-translate-y-px hover:border-brand-500 hover:text-brand-700"
                      >
                        {tr(job.label)}
                      </TrackedLink>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 hidden sm:block">
                <p className="text-sm text-ink-500">{tr("Or fix a picture you already have, free:")}</p>
                <ToolPills location="home_hero_tool" locale={locale} />
              </div>
            </div>

            {/* Beside the text on a desktop. Each picture opens the maker that made it, like the row on a phone. */}
            <ul className="hidden grid-cols-3 gap-3 pr-2 lg:grid xl:gap-4">
              {HERO_COVERS.map((item, i) => (
                <li
                  key={item.src}
                  className={
                    // Both cards of a column share one offset, so the columns step without the rows overlapping.
                    ["-rotate-2", "translate-y-5 rotate-1", "translate-y-2 rotate-2", "rotate-1", "translate-y-5 -rotate-1", "translate-y-2 rotate-2"][i]
                  }
                >
                  <TrackedLink
                    href={`/create/${item.maker}`}
                    event="cta_click"
                    eventParams={{ location: "home_hero_cover", target: item.maker }}
                    aria-label={tr("{name}: open the maker", { name: tr(item.name) })}
                    className="block overflow-hidden rounded-2xl bg-white p-1 shadow-lift ring-1 ring-ink-200 transition duration-200 hover:scale-[1.05] hover:ring-brand-500 focus-visible:scale-[1.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    <SiteImage
                      src={item.src}
                      alt={tr(item.name)}
                      width={300}
                      height={450}
                      sizes="130px"
                      className={`aspect-[2/3] w-[108px] rounded-xl xl:w-[128px] ${item.contain ? "bg-white object-contain" : "object-cover"}`}
                    />
                  </TrackedLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {trends.length > 0 && trendCategory && (
          <section className="mt-16">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
                  <Link href={categoryPath(trendCategory.id)} className="hover:text-brand-700">
                    {tr("Trending photo looks")}
                  </Link>
                </h2>
              </div>
              <Link
                href="/create/photo-trend-maker"
                className="hidden shrink-0 text-sm font-medium text-brand-700 hover:underline sm:block"
              >
                {tr("Open the Photo Trend Maker →")}
              </Link>
            </div>
            <ul className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {trends.map((card) => (
                <li key={card.href}>
                  <Link href={card.href} className="group block">
                    <SiteImage
                      src={card.cover.url}
                      alt={card.cover.alt}
                      width={card.cover.width}
                      height={card.cover.height}
                      sizes="(min-width: 1024px) 14vw, (min-width: 640px) 25vw, 33vw"
                      className="aspect-[2/3] w-full rounded-xl border border-ink-200 object-cover shadow-soft transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lift"
                    />
                    <p className="mt-2 text-sm font-medium text-ink-900 group-hover:text-brand-700">{card.label}</p>
                  </Link>
                </li>
              ))}
              <li className="flex items-center justify-center rounded-xl border border-dashed border-brand-200 bg-brand-50/60 p-3 text-center">
                <Link href="/create/photo-trend-maker" className="text-sm font-semibold text-brand-700 hover:underline">
                  {tr("Try your own photo →")}
                </Link>
              </li>
            </ul>
          </section>
        )}

        <ToolStrip location="home_tools" locale={locale} />

        {categories.map((category) => (
          <CategorySection key={category.id} category={category} locale={locale} />
        ))}

        <section className="mt-20">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{tr("How PiCraft works")}</h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="panel p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  <span className="sr-only">{tr("Step ")}</span>
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold text-ink-950">{tr(step.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-700">{tr(step.body)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-20">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{tr("Why use PiCraft")}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PROMISES.map((item) => (
              <div key={item.title} className="rounded-2xl border border-ink-200 bg-ink-50 p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-2xl shadow-soft">
                  {item.icon}
                </span>
                <h3 className="mt-3 font-semibold text-ink-950">{tr(item.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-700">{tr(item.body)}</p>
              </div>
            ))}
          </div>
        </section>

        {resourceGuides.length > 0 && (
          <section className="mt-20">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{tr("Size guides and how-tos")}</h2>
              </div>
              <Link href="/sizes" className="hidden shrink-0 text-sm font-medium text-brand-700 hover:underline sm:block">
                {tr("All size guides →")}
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {resourceGuides.map((guide) => (
                <GuideCard key={`${guide.kind}-${guide.slug}`} guide={guide} />
              ))}
            </div>
            <p className="mt-4 text-sm text-ink-500">
              {tr("Also:")}{" "}
              <Link href="/tools/image-size-checker" className="font-medium text-brand-700 hover:underline">
                {tr("image size checker")}
              </Link>
              ,{" "}
              <Link href="/blog" className="font-medium text-brand-700 hover:underline">
                {tr("blog")}
              </Link>
              ,{" "}
              <Link href="/gallery" className="font-medium text-brand-700 hover:underline">
                {tr("design gallery")}
              </Link>
              .
            </p>
          </section>
        )}

        <section className="mt-20 max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{tr("Made with AI, used responsibly")}</h2>
          <p className="mt-4 text-base leading-relaxed text-ink-700">
            {tr("AI can slip on a letter in a name or a digit in a price, so proofread before you print or publish.")}{" "}
            {tr(
              "Marketplaces, listing services and platforms such as YouTube have their own rules for edited or AI-generated images, and each maker page lists the ones that apply. More on the",
            )}{" "}
            <Link href="/about" className="font-medium text-brand-700 underline underline-offset-2">
              {tr("About page")}
            </Link>{" "}
            {tr("and in the")}{" "}
            <Link href="/privacy" className="font-medium text-brand-700 underline underline-offset-2">
              {tr("Privacy Policy")}
            </Link>
            .
          </p>
        </section>

        <section className="mt-20 max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{tr("Questions")}</h2>
          <div className="mt-6 divide-y divide-ink-200 border-y border-ink-200">
            {FAQ.map((item, faqIndex) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink-900">
                  {tr(item.q)}
                  <span className="text-ink-500 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-700">
                  {faqIndex === 7 ? tr(item.a, { days: FILE_RETENTION_DAYS }) : tr(item.a)}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="relative mt-20 overflow-hidden rounded-3xl bg-ink-950 px-6 py-12 text-center sm:px-12 sm:py-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_90%_at_50%_0%,rgb(255_90_54/0.35),transparent_70%)]"
          />
          <div className="relative">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{tr("Ready to make your first design?")}</h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <TrackedLink
                href="/create"
                event="cta_click"
                eventParams={{ location: "home_footer", target: "all_makers" }}
                className="btn-primary"
              >
                {tr("Browse all makers")}
              </TrackedLink>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}