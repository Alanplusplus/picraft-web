"use client";

import Link from "@/components/link";
import { useT } from "@/components/locale-provider";

export default function NotFound() {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">{t("notFound.title")}</h1>
      <p className="mt-3 text-ink-700">{t("notFound.body")}</p>
      <Link
        href="/create"
        className="btn-primary mt-6"
      >
        {t("notFound.cta")}
      </Link>
    </div>
  );
}
