"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { usePacks } from "@/lib/checkout";
import { EDITS, type EditOp, primaryImage, whyNot } from "@/lib/edits";
import { pollTask } from "@/lib/poll-task";
import { TOOL_ALLOWANCE } from "@/lib/pricing";
import type { TaskView } from "@/lib/types";

import { ImageEditor } from "./image-editor";
import { useSession } from "./session-provider";

const OPS: EditOp[] = ["enhance", "upscale2", "upscale4", "cutout"];

const button =
  "inline-flex items-center gap-1.5 rounded-lg border border-ink-300 bg-white px-3 py-1.5 text-sm font-medium text-ink-900 shadow-sm transition hover:border-ink-400 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-ink-300 disabled:hover:bg-white";

/**
 * What can be done with a finished picture: enhance it, enlarge it, cut the subject out, or open the free editor. The
 * first three run on the server, cost no credits and use one of the day's allowance (a small one for everybody, a larger
 * one once the account has bought credits or a plan); each comes back as a new design of its own, which is handed to
 * `onResult` and also appears in My files. The free editor never leaves the browser and has no limit.
 */
export function ImageActions({
  task,
  source,
  locked = false,
  onResult,
  onBusyChange,
}: {
  task: TaskView;
  source: "generator" | "history" | "tool";
  /** The design still has the watermark: the server refuses to enhance, enlarge or cut it out until the account has paid. */
  locked?: boolean;
  onResult: (task: TaskView) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { account, ready, setAccount, refresh } = useSession();
  const { enabled: canBuy } = usePacks();
  const [job, setJob] = useState<{ op: EditOp; phase: "submitting" | "processing" } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);

  const picture = primaryImage(task);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    if (!job) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [job]);

  if (!picture) return null;
  const file = picture;

  const quota = account?.tools;
  const usedUp = quota !== undefined && quota.remaining <= 0;

  async function run(op: EditOp) {
    setError(null);
    setElapsed(0);
    setJob({ op, phase: "submitting" });
    onBusyChange(true);
    const params = { op, scene: task.scene, source };
    trackEvent("edit_submit", params);

    const res = await api.processTask(task.task_id, op, file.id);
    if (res.code !== 200 || !res.data) {
      setJob(null);
      onBusyChange(false);
      setError(res.message);
      trackEvent("edit_fail", { ...params, reason: res.code === 429 ? "quota" : "rejected" });
      if (res.code === 429) await refresh();
      return;
    }
    setAccount(res.data.account);
    setJob({ op, phase: "processing" });

    const outcome = await pollTask(res.data.task_id, () => cancelled.current);
    if (cancelled.current) return;
    setJob(null);
    onBusyChange(false);
    if (!("task" in outcome)) {
      setError(outcome.error);
      trackEvent("edit_fail", { ...params, reason: "failed" });
      await refresh(); // a failed edit does not count toward the allowance
      return;
    }
    trackEvent("edit_success", params);
    onResult(outcome.task);
  }

  const busy = job !== null;

  return (
    <div className="rounded-xl border border-ink-200 bg-ink-50/70 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">Edit this image</p>
        {quota && !locked && (
          <p className={`text-xs ${usedUp ? "font-medium text-brand-700" : "text-ink-500"}`}>
            {quota.remaining} of {quota.limit} {quota.buyer ? "" : "free "}edits left today
            {!quota.buyer && canBuy && (
              <>
                {" · "}
                <Link href="/pricing" className="underline underline-offset-2 hover:text-ink-900">
                  {TOOL_ALLOWANCE.buyer} a day with credits or a plan
                </Link>
              </>
            )}
          </p>
        )}
      </div>
      {locked && (
        <p className="mt-1 text-xs text-ink-500">Enhance, enlarge and remove background work once the watermark is removed.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {(locked ? [] : OPS).map((op) => {
          const reason = whyNot(op, file) ?? (usedUp ? "You have used today's edits. They come back within 24 hours." : null);
          return (
            <button
              key={op}
              type="button"
              disabled={!ready || busy || reason !== null}
              title={reason ?? EDITS[op].hint}
              onClick={() => void run(op)}
              className={button}
            >
              {EDITS[op].label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setEditing(true);
            trackEvent("editor_open", { scene: task.scene, source });
          }}
          className={button}
        >
          Free editor
          <span className="text-xs font-normal text-ink-500">crop, resize, adjust…</span>
        </button>
      </div>

      {job && (
        <div role="status" className="mt-3 flex items-start gap-2.5">
          <span className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          <div className="text-sm text-ink-800">
            {EDITS[job.op].doing}… {elapsed}s
            <p className="text-xs text-ink-500">
              {job.op === "upscale4" ? "Can take up to a minute. " : "Usually under half a minute. "}Your current picture
              stays as it is.
            </p>
          </div>
        </div>
      )}
      {error && <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{error}</p>}

      {editing && (
        <ImageEditor
          src={`/api/task/${encodeURIComponent(task.task_id)}/file?file=${encodeURIComponent(file.id)}`}
          scene={task.scene}
          startFormat={file.format === "jpg" || file.format === "webp" ? file.format : "png"}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
