"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { usePacks } from "@/lib/checkout";
import { EDITS, FIX_COST, FIX_LANGUAGES, FIXES, type EditOp, type FixKind, fixKinds, primaryImage, whyNot } from "@/lib/edits";
import { pollTask } from "@/lib/poll-task";
import { TOOL_ALLOWANCE } from "@/lib/pricing";
import { describeRefusal } from "@/lib/refusal";
import type { TaskView } from "@/lib/types";

import { CreditsDialog } from "./credits-dialog";
import { FixDialog } from "./fix-dialog";
import { ImageEditor } from "./image-editor";
import { RefusalHelp } from "./refusal-help";
import { useSession } from "./session-provider";

const OPS: EditOp[] = ["enhance", "upscale2", "upscale4", "cutout"];

const button =
  "inline-flex items-center gap-1.5 rounded-lg border border-ink-300 bg-white px-3 py-1.5 text-sm font-medium text-ink-900 shadow-sm transition hover:border-ink-400 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-ink-300 disabled:hover:bg-white";

/** The words that say what a fix will do, for the credits window. */
function fixSummary(kind: FixKind, fields: Record<string, string>): string {
  if (kind === "text") return `“${fields.from}” → “${fields.to}”`;
  if (kind === "translate") return `Into ${FIX_LANGUAGES.find((item) => item.value === fields.language)?.label ?? "another language"}`;
  if (kind === "recolor") return `${fields.target} → ${fields.color}`;
  return `Remove ${fields.target}`;
}

/** What is running now: the line that names it and a note on how long it takes. */
interface Job {
  doing: string;
  note: string;
  phase: "submitting" | "processing";
}

/**
 * What can be done with a finished picture. A design from a maker that offers them first gets the fixes (change a text,
 * translate, recolor, remove something): the AI draws it again with that one change, which costs a credit. Then come
 * enhance, enlarge and cut the subject out, which run on the server, cost no credits and use one of the day's allowance
 * (a small one for everybody, a larger one once the account has bought credits or a plan), and the free editor, which
 * never leaves the browser and has no limit. Each of the server's results comes back as a new design of its own, which
 * is handed to `onResult` and also appears in My files.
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
  const [job, setJob] = useState<Job | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [appeal, setAppeal] = useState<{ requestId?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  // The fix whose window is open, and the one waiting for the account to have a credit.
  const [fixing, setFixing] = useState<FixKind | null>(null);
  const [pending, setPending] = useState<{ kind: FixKind; fields: Record<string, string> } | null>(null);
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
  const fixes = fixKinds(task);
  const outOfCredits = ready && account !== null && account.credits < FIX_COST;

  async function run(op: EditOp) {
    setError(null);
    setAppeal(null);
    setElapsed(0);
    setJob({
      doing: EDITS[op].doing,
      note: op === "upscale4" ? "Can take up to a minute. " : "Usually under half a minute. ",
      phase: "submitting",
    });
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
    setJob((current) => current && { ...current, phase: "processing" });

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

  /** The fix window was filled in: ask for credits first when there are none, else start it. */
  function submitFix(kind: FixKind, fields: Record<string, string>) {
    setFixing(null);
    if (outOfCredits) {
      setPending({ kind, fields });
      trackEvent("credits_exhausted", { scene: task.scene, source: "fix" });
      return;
    }
    void runFix(kind, fields);
  }

  async function runFix(kind: FixKind, fields: Record<string, string>) {
    setError(null);
    setAppeal(null);
    setElapsed(0);
    setJob({ doing: FIXES[kind].doing, note: "Usually under a minute. ", phase: "submitting" });
    onBusyChange(true);
    const params = { kind, scene: task.scene, source };
    trackEvent("fix_submit", params);

    const res = await api.fixTask(task.task_id, kind, fields);
    if (res.code !== 200 || !res.data) {
      setJob(null);
      onBusyChange(false);
      const refusal = describeRefusal(res.code, res.data);
      // The safety check or the pause stopped the words (nothing broke); anything else is a fault or a missing credit.
      trackEvent(refusal.event === "generate_blocked" ? "fix_blocked" : "fix_fail", { ...params, reason: refusal.reason });
      if (refusal.appealable) setAppeal({ requestId: refusal.requestId });
      if (res.code === 402) {
        // The balance on this page was out of date: the credits window takes over.
        await refresh();
        setPending({ kind, fields });
        return;
      }
      setError(res.message);
      return;
    }
    setAccount(res.data.account);
    setJob((current) => current && { ...current, phase: "processing" });

    const outcome = await pollTask(res.data.task_id, () => cancelled.current);
    if (cancelled.current) return;
    setJob(null);
    onBusyChange(false);
    if (!("task" in outcome)) {
      setError(outcome.error);
      trackEvent("fix_fail", { ...params, reason: "failed" });
      await refresh(); // the credit of a failed fix is given back
      return;
    }
    trackEvent("fix_success", params);
    onResult(outcome.task);
  }

  const busy = job !== null;

  return (
    <div className="rounded-xl border border-ink-200 bg-ink-50/70 p-3">
      {fixes.length > 0 && (
        <div className="mb-3 border-b border-ink-200 pb-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">Fix something</p>
            <p className="text-xs text-ink-500">
              The AI redraws it with one change · {FIX_COST} {FIX_COST === 1 ? "credit" : "credits"} each
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {fixes.map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={!ready || busy}
                title={FIXES[kind].hint}
                onClick={() => {
                  trackEvent("fix_open", { kind, scene: task.scene, source });
                  setFixing(kind);
                }}
                className={button}
              >
                {FIXES[kind].label}
              </button>
            ))}
          </div>
        </div>
      )}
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
            {job.doing}… {elapsed}s
            <p className="text-xs text-ink-500">
              {job.note}Your current picture stays as it is.
            </p>
          </div>
        </div>
      )}
      {error && <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{error}</p>}
      {appeal && (
        <div className="mt-2">
          <RefusalHelp requestId={appeal.requestId} />
        </div>
      )}

      <FixDialog kind={fixing} watermarked={locked} onSubmit={submitFix} onClose={() => setFixing(null)} />
      {pending && (
        <CreditsDialog
          open
          onClose={() => setPending(null)}
          source="fix"
          task={{
            title: FIXES[pending.kind].label,
            image: task.thumb_url ?? task.preview_url,
            details: [fixSummary(pending.kind, pending.fields)],
            downloads: [],
            cost: FIX_COST,
          }}
          enough={!outOfCredits}
          onCreate={() => {
            const next = pending;
            setPending(null);
            void runFix(next.kind, next.fields);
          }}
        />
      )}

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
