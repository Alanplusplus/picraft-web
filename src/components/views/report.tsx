import type { Metadata } from "next";

import Link from "@/components/link";

import { ReportForm } from "@/components/report-form";
import { type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";
import { getTr } from "@/lib/tm";

export function reportMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    absoluteTitle: tr("Report Abuse – Report an Image or a Photo | PiCraft"),
    description: tr(
      "Report a {site} design or a photo that was used without permission. Content about children, nudity or fakes of real people is taken down at once while we look.",
      { site: SITE_NAME },
    ),
    path: "/report",
    locale,
  });
}

export function ReportView({ locale, taskId }: { locale: Locale; taskId: string }) {
  const tr = getTr(locale);
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">{tr("Report abuse")}</h1>
      <div className="mt-6 space-y-3 text-sm leading-relaxed text-ink-700">
        <p>
          {tr("Use this form to report a design made with {site}, or a photo of you that someone used without your permission. It takes a minute and you do not need an account. You can also write to", { site: SITE_NAME })}{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-brand-700 hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        <p>
          {tr(
            "Reports about a child, sexual content, a fake of a real person or a photo used without permission are acted on first: if you name the design, it is taken down at once and stays down until a person has looked at it. The",
          )}{" "}
          <Link href="/aup" className="font-medium text-brand-700 hover:underline">
            {tr("Acceptable Use Policy")}
          </Link>{" "}
          {tr("explains what is not allowed, how fast we answer and what happens to accounts that break it.")}
        </p>
        <p>{tr("If a child is in danger, or you are being threatened, contact your local emergency number or police first.")}</p>
      </div>
      <ReportForm taskId={taskId} />
    </div>
  );
}