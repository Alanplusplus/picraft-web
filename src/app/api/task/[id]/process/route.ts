import { NextResponse } from "next/server";

import { proxy } from "@/lib/backend";
import { sanitizeGaIds } from "@/lib/ga-ids";

/** An edit of a finished design that runs on the server: enhance, enlarge 2x or 4x, or cut out the subject. It uses the daily allowance, not credits. */
export async function POST(request: Request, ctx: RouteContext<"/api/task/[id]/process">) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { op?: unknown; file?: unknown; ga?: unknown } | null;
  if (typeof body?.op !== "string") return NextResponse.json({ code: 400, message: "Missing edit.", data: null });
  return proxy(`/v1/tasks/${encodeURIComponent(id)}/process`, {
    method: "POST",
    body: { op: body.op, file: typeof body.file === "string" ? body.file : null, ga: sanitizeGaIds(body.ga) },
  });
}
