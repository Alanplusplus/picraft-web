"use client";

import Link from "@/components/link";

import { useT } from "./locale-provider";

/**
 * A line under every photo field. Adding a photo is not blocked by a tick box; using the field means the visitor
 * accepts the rules written here (and in the Terms and the Acceptable Use Policy). Kept to two short lines on a phone.
 */
export function UploadNotice() {
  const t = useT();
  return (
    <p className="mt-2 text-xs leading-snug text-ink-500">
      {t("upload.notice")}{" "}
      <Link href="/aup" className="font-medium text-ink-700 underline underline-offset-2">
        {t("upload.aup")}
      </Link>
    </p>
  );
}
