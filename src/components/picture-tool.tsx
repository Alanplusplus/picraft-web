"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { usePacks } from "@/lib/checkout";
import { EDITS, type EditOp, whyNot } from "@/lib/edits";
import { inspectPicture, typedPicture } from "@/lib/image-file";
import { pollTask } from "@/lib/poll-task";
import { TOOL_ALLOWANCE } from "@/lib/pricing";
import type { TaskView } from "@/lib/types";

import { ResultFiles } from "./result-files";
import { useSession } from "./session-provider";
import { UploadNotice } from "./upload-notice";

interface Picked {
  file: File;
  /** An address of the file on this device, for the preview and the comparison. Revoked when it is replaced. */
  url: string;
  width: number;
  height: number;
}

type Phase = "uploading" | "processing";

/**
 * A free tool for any picture: the visitor drops in a JPG, PNG or WebP, the server enlarges, enhances or cuts out it
 * (backend/app/services/edits.py), and the result comes back with its download links. No credits are spent: each use
 * counts against the account's daily allowance, a small one for everybody and a larger one once the account has
 * bought credits or a plan. The result is a design of its own and also reaches My files.
 */
export function PictureTool({ slug, ops, prompt }: { slug: string; ops: EditOp[]; prompt: string }) {
  const { account, ready, setAccount, refresh } = useSession();
  const { enabled: canBuy } = usePacks();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [op, setOp] = useState<EditOp>(ops[0]);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<{ message: string; quota: boolean } | null>(null);
  const [result, setResult] = useState<{ task: TaskView; before: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const cancelled = useRef(false);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!phase) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  function forget() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPicked(null);
    setResult(null);
    setError(null);
  }

  async function choose(file: File | undefined) {
    if (!file || phase) return;
    setError(null);
    setResult(null);
    setReading(true);
    try {
      const size = await inspectPicture(file);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(file);
      urlRef.current = url;
      setPicked({ file, url, ...size });
      trackEvent("tool_pick", { tool: slug });
    } catch (e) {
      setPicked(null);
      setError({ message: e instanceof Error ? e.message : "This image could not be read.", quota: false });
    } finally {
      setReading(false);
    }
  }

  const quota = account?.tools;
  const usedUp = quota !== undefined && quota.remaining <= 0;
  const reason = picked ? whyNot(op, picked) : null;

  async function run() {
    if (!picked || phase) return;
    const current = picked;
    const params = { tool: slug, op };
    setError(null);
    setElapsed(0);
    setPhase("uploading");
    trackEvent("tool_submit", params);

    const fail = (message: string, why: string, isQuota = false) => {
      setPhase(null);
      setError({ message, quota: isQuota });
      trackEvent("tool_fail", { ...params, reason: why });
    };

    // The picture goes to storage as it is, up to 12 MB, without being compressed again.
    const uploaded = await api.uploadFile(typedPicture(current.file));
    if (cancelled.current) return;
    if (uploaded.code !== 200 || !uploaded.data) {
      fail(uploaded.message, "upload");
      return;
    }

    const started = await api.editUpload(op, uploaded.data.url);
    if (cancelled.current) return;
    if (started.code !== 200 || !started.data) {
      fail(started.message, started.code === 429 ? "quota" : "rejected", started.code === 429);
      if (started.code === 429) await refresh();
      return;
    }
    setAccount(started.data.account);
    setPhase("processing");

    const outcome = await pollTask(started.data.task_id, () => cancelled.current);
    if (cancelled.current) return;
    setPhase(null);
    if (!("task" in outcome)) {
      setError({ message: outcome.error, quota: false });
      trackEvent("tool_fail", { ...params, reason: "failed" });
      await refresh(); // a failed edit does not count toward the allowance
      return;
    }
    trackEvent("tool_success", params);
    setResult({ task: outcome.task, before: current.url });
    await refresh();
  }

  const busy = phase !== null;
  const info = EDITS[op];

  return (
    <section aria-label="Tool" className="panel mt-8 p-4 sm:p-6">
      {result ? (
        <div className="space-y-4">
          <ResultFiles key={result.task.task_id} task={result.task} source="tool" before={result.before} layout="dialog" />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
            <p className="text-sm text-ink-500">
              This picture is also in{" "}
              <Link href="/history" className="font-medium text-brand-700 underline underline-offset-2">
                My files
              </Link>{" "}
              for a while.
            </p>
            <button type="button" onClick={forget} className="btn-secondary !px-4 !py-2">
              Do another picture
            </button>
          </div>
        </div>
      ) : (
        <>
          {!picked ? (
            <label
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void choose(event.dataTransfer.files[0]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-12 text-center transition focus-within:ring-2 focus-within:ring-ink-900 ${
                dragging ? "border-brand-500 bg-brand-50" : "border-ink-300 bg-white hover:border-ink-500"
              }`}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => {
                  void choose(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <span className="text-base font-semibold text-ink-900">{reading ? "Reading the image…" : prompt}</span>
              <span className="mt-1 text-sm text-ink-500">Drop it here or click to choose. JPG, PNG or WebP, up to 12 MB.</span>
            </label>
          ) : (
            <div className="grid gap-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={picked.url}
                alt="The picture you chose"
                className="checkerboard mx-auto max-h-64 w-auto max-w-full rounded-xl border border-ink-200 sm:max-h-72"
              />
              <div className="min-w-0 space-y-4">
                <div>
                  <p className="truncate text-sm font-semibold text-ink-950" title={picked.file.name}>
                    {picked.file.name}
                  </p>
                  <p className="text-sm text-ink-500">
                    {picked.width}×{picked.height} px
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={forget}
                    className="mt-1 text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800 disabled:opacity-50"
                  >
                    Choose another picture
                  </button>
                </div>

                {ops.length > 1 && (
                  <div>
                    <div role="radiogroup" aria-label="What to do" className="flex flex-wrap gap-2">
                      {ops.map((item) => {
                        const why = whyNot(item, picked);
                        return (
                          <button
                            key={item}
                            type="button"
                            role="radio"
                            aria-checked={op === item}
                            disabled={busy || why !== null}
                            title={why ?? EDITS[item].hint}
                            onClick={() => setOp(item)}
                            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              op === item
                                ? "border-ink-950 bg-ink-950 text-white"
                                : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                            }`}
                          >
                            {EDITS[item].label}
                          </button>
                        );
                      })}
                    </div>
                    {ops.map((item) => {
                      const why = whyNot(item, picked);
                      return why ? (
                        <p key={item} className="mt-2 text-xs text-ink-500">
                          {EDITS[item].label}: {why}
                        </p>
                      ) : null;
                    })}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    disabled={!ready || busy || reason !== null || usedUp}
                    onClick={() => void run()}
                    className="btn-primary"
                  >
                    {busy ? `${info.doing}…` : info.label}
                  </button>
                  {reason && <p className="mt-2 text-sm text-brand-700">{reason}</p>}
                  {!reason && <p className="mt-2 text-xs text-ink-500">{info.hint}</p>}
                </div>
              </div>
            </div>
          )}

          {phase && (
            <div role="status" className="mt-5 flex items-start gap-2.5">
              <span className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
              <div className="text-sm text-ink-800">
                {phase === "uploading" ? "Uploading" : info.doing}… {elapsed}s
                <p className="text-xs text-ink-500">
                  {op === "upscale4" ? "Can take up to a minute. " : "Usually under half a minute. "}Keep this page open.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p>{error.message}</p>
              {error.quota && canBuy && (
                <p className="mt-1">
                  <Link href="/pricing" className="font-semibold underline underline-offset-2">
                    See credits and plans
                  </Link>
                </p>
              )}
            </div>
          )}

          <UploadNotice />
        </>
      )}

      {/* The edit buttons under a result show the allowance themselves. */}
      {!result && (
        <p className={`mt-4 text-xs ${usedUp ? "font-medium text-brand-700" : "text-ink-500"}`}>
          {quota ? (
            <>
              {quota.remaining} of {quota.limit} {quota.buyer ? "" : "free "}uses left today
            </>
          ) : (
            <>{TOOL_ALLOWANCE.free} free uses a day</>
          )}
          {!quota?.buyer && canBuy && (
            <>
              {" · "}
              <Link href="/pricing" className="underline underline-offset-2 hover:text-ink-900">
                {TOOL_ALLOWANCE.buyer} a day with credits or a plan
              </Link>
            </>
          )}
          {" · No sign-up, no credits spent"}
        </p>
      )}
    </section>
  );
}
