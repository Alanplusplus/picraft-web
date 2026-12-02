import { NextResponse } from "next/server";

import { proxy } from "@/lib/backend";
import { clientIp } from "@/lib/route-helpers";
import { rateLimited } from "@/lib/server-rate-limit";

/**
 * A signed form for sending one picture straight from the browser to the storage bucket. Only this small request goes
 * through the web host; the picture itself does not, so it is not held to the host's request size limit.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { content_type?: unknown; size?: unknown } | null;
  if (typeof body?.content_type !== "string" || typeof body.size !== "number" || !Number.isFinite(body.size)) {
    return NextResponse.json({ code: 400, message: "Please upload a JPG, PNG or WebP image up to 12 MB.", data: null });
  }
  if (rateLimited(`upload-sign:${clientIp(request)}`, 60, 10 * 60_000)) {
    return NextResponse.json({ code: 429, message: "Too many uploads. Please wait a few minutes and try again.", data: null });
  }
  return proxy("/v1/uploads/sign", {
    method: "POST",
    body: { content_type: body.content_type, size: Math.floor(body.size) },
  });
}
