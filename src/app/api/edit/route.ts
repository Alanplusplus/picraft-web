import { NextResponse } from "next/server";

import { proxy } from "@/lib/backend";
import { sanitizeGaIds } from "@/lib/ga-ids";
import { clientIp } from "@/lib/route-helpers";
import { rateLimited } from "@/lib/server-rate-limit";

/** The choices an edit may carry (the text reader: how the summary is written and in which language): a few short words. */
function sanitizeOptions(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const clean: Record<string, string> = {};
  for (const [key, item] of Object.entries(value).slice(0, 4)) {
    if (typeof item === "string" && /^[a-z]{1,16}$/.test(key) && /^[a-z-]{1,16}$/.test(item)) clean[key] = item;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/**
 * An edit of a picture the visitor uploaded (enhance, cut out the subject, read the text and summarize it), for the free
 * tools under /tools. It uses the account's daily allowance, not credits. The backend only accepts a link /api/upload/sign
 * (or the older /api/upload) handed out to this visitor.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    op?: unknown;
    image?: unknown;
    options?: unknown;
    ga?: unknown;
  } | null;
  if (typeof body?.op !== "string" || typeof body.image !== "string" || !body.image) {
    return NextResponse.json({ code: 400, message: "Choose an image first.", data: null });
  }
  // The daily allowance is per account, and a device can open many accounts: this slows a script down on one address.
  if (rateLimited(`edit:${clientIp(request)}`, 40, 10 * 60_000)) {
    return NextResponse.json({ code: 429, message: "Too many requests. Please wait a few minutes and try again.", data: null });
  }
  return proxy("/v1/edits", {
    method: "POST",
    body: { op: body.op, image: body.image, options: sanitizeOptions(body.options), ga: sanitizeGaIds(body.ga) },
  });
}
