"use client";

import Link from "@/components/link";
import { useT } from "@/components/locale-provider";
import { useEffect } from "react";

import { trackEvent } from "@/lib/analytics";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    // The digest matches the server log entry; in production the message of a server error is hidden by Next.js.
    trackEvent("exception", { description: (error.digest ? `digest:${error.digest}` : error.message).slice(0, 100), fatal: true });
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">{t("error.title")}</h1>
      <p className="mt-3 text-ink-700">{t("error.body")}</p>
      {error.digest && <p className="mt-2 text-sm text-ink-500">{t("error.reference", { id: error.digest })}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="btn-primary"
        >
          {t("error.retry")}
        </button>
        <Link
          href="/create"
          className="btn-secondary"
        >
          {t("notFound.cta")}
        </Link>
      </div>
    </div>
  );
}
