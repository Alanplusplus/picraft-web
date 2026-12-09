import { NextResponse } from "next/server";

import { getSessionToken, proxy } from "@/lib/backend";
import { FIX_TARGET_MAX, FIX_TEXT_MAX } from "@/lib/edits";
import { sanitizeGaIds } from "@/lib/ga-ids";
import { screenPrompt } from "@/lib/moderation";
import { clientIp } from "@/lib/route-helpers";
import { rateLimited } from "@/lib/server-rate-limit";

/** The fields of each kind of fix that hold words the visitor typed, which the safety check reads. A color and a language are menu choices. */
const FREE_TEXT: Record<string, string[]> = { text: ["from", "to"], recolor: ["target"], remove: ["target"] };

/**
 * A fix of a finished design (change a text, translate it, recolor or remove something). It costs a credit, like a
 * generation, and the words typed into it go through the same Waffo Prompt Sift check before anything reaches the model or
 * costs anything. The backend builds the instruction for the model from these fields; the visitor never writes it.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/task/[id]/fix">) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { kind?: unknown; fields?: unknown; ga?: unknown } | null;
  if (typeof body?.kind !== "string") return NextResponse.json({ code: 400, message: "Missing fix.", data: null });

  // Only short strings go on: the backend checks them again, this keeps a huge body from reaching the safety check.
  const fields: Record<string, string> = {};
  if (body.fields && typeof body.fields === "object") {
    for (const [key, value] of Object.entries(body.fields as Record<string, unknown>)) {
      if (typeof value === "string" && value.length <= Math.max(FIX_TEXT_MAX, FIX_TARGET_MAX) * 4) fields[key.slice(0, 16)] = value;
    }
  }

  const ip = clientIp(request);
  // A credit is spent on each one, but a device can open many accounts: this slows a script down on one address.
  if (rateLimited(`fix:${ip}`, 30, 10 * 60_000)) {
    return NextResponse.json({ code: 429, message: "Too many requests. Please wait a few minutes and try again.", data: null });
  }

  const token = await getSessionToken();
  if (token) {
    const text = (FREE_TEXT[body.kind] ?? [])
      .map((key) => fields[key]?.trim())
      .filter(Boolean)
      .join("\n");
    const screened = await screenPrompt(text, { token, ip, scene: `fix-${body.kind}`.slice(0, 40) });
    if (!screened.ok) return NextResponse.json({ code: screened.code, message: screened.message, data: screened.data });
  }

  return proxy(`/v1/tasks/${encodeURIComponent(id)}/fix`, {
    method: "POST",
    body: { kind: body.kind.slice(0, 16), fields, ga: sanitizeGaIds(body.ga) },
  });
}
