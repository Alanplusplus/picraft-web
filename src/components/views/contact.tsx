import type { Metadata } from "next";

import { ProsePage, type ProseSection } from "@/components/prose-page";
import { msg, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { LEGAL_ADDRESS, LEGAL_ENTITY, SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";
import { getTr } from "@/lib/tm";

const SECTIONS_SRC = [
  {
    heading: msg("Email us"),
    paragraphs: [msg("Write to {email}. We read every message and reply as soon as we can. Plain text is fine, and screenshots help.")],
  },
  {
    heading: msg("Help with a design"),
    paragraphs: [msg("Tell us which maker you used and what went wrong. It helps to include:")],
    items: [
      msg("your Reference ID, shown at the bottom of My files;"),
      msg("the details you entered, so we can reproduce the problem;"),
      msg("a screenshot or the downloaded file, if the output looks wrong."),
    ],
  },
  {
    heading: msg("Report abuse"),
    paragraphs: [
      msg(
        `To report a design, or a photo of you that someone used without your permission, use the report form at /report or write to {email} with the subject "Report abuse". A design that is reported for involving a child, sexual content, a fake of a real person or a photo used without permission is taken down at once. The Acceptable Use Policy at /aup explains the rules, our response times and how to appeal.`,
      ),
    ],
  },
  {
    heading: msg("Billing and refunds"),
    paragraphs: [
      msg(
        "Credit packs and subscriptions are handled by Waffo, our merchant of record. You can cancel a subscription yourself with Manage subscription on the pricing page, or ask us by email. For a refund, a receipt or a problem with a payment, email {email} from the address you used at checkout and include the order number from your receipt. Refunds follow Waffo's refund policy; the Terms of Service explain how to ask for one.",
      ),
    ],
  },
  {
    heading: msg("Delete my data"),
    paragraphs: [
      msg(
        "Email us with your Reference ID (or links to the files you want removed) and we will delete the related files and records within 30 days. The Privacy Policy explains what we keep and for how long.",
      ),
    ],
  },
  {
    heading: msg("Copyright and content complaints"),
    paragraphs: [
      msg(
        "If you believe something made with {site} infringes your rights, send the link to the file, a description of your work, your contact details and a statement that you are authorised to act. The Terms of Service describe how we handle complaints.",
      ),
    ],
  },
  {
    heading: msg("Feedback and new makers"),
    paragraphs: [
      msg("Tell us which thing you wish PiCraft could make, or which platform spec we have out of date. We use these messages to decide what to build and what to fix next."),
    ],
  },
] as const;

type SectionSrc = { heading: string; paragraphs?: readonly string[]; items?: readonly string[] };

function buildSections(tr: ReturnType<typeof getTr>): ProseSection[] {
  const base = (SECTIONS_SRC as readonly SectionSrc[]).map((section) => ({
    heading: tr(section.heading),
    paragraphs: section.paragraphs?.map((p) => {
      if (p.includes("{site}")) return tr(p, { site: SITE_NAME });
      if (p.includes("{email}")) return tr(p, { email: SUPPORT_EMAIL });
      return tr(p);
    }),
    items: section.items?.map((item: string) => tr(item)),
  }));
  if (LEGAL_ENTITY) {
    const operator = `${LEGAL_ENTITY}${LEGAL_ADDRESS ? `, ${LEGAL_ADDRESS}` : ""}`;
    base.push({
      heading: tr("Company details"),
      paragraphs: [tr("{site} is operated by {operator}.", { site: SITE_NAME, operator })],
      items: undefined,
    });
  }
  return base;
}

export function contactMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    absoluteTitle: tr("Contact PiCraft – Help, Deletion & Copyright Requests"),
    description: tr("Contact {site} for help with a design, a deletion request, a copyright complaint or feedback. Email {email}.", {
      site: SITE_NAME,
      email: SUPPORT_EMAIL,
    }),
    path: "/contact",
    locale,
  });
}

export function ContactView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  return (
    <ProsePage
      locale={locale}
      title={tr("Contact")}
      intro={[tr("Questions, problems or ideas? Here is how to reach {site}.", { site: SITE_NAME })]}
      sections={buildSections(tr)}
      numbered={false}
      showUpdated={false}
    >
      <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-primary mt-10">
        {tr("Email {email}", { email: SUPPORT_EMAIL })}
      </a>
    </ProsePage>
  );
}