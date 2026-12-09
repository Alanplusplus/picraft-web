"use client";

import Link from "@/components/link";
import { useEffect, useId, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { usePacks } from "@/lib/checkout";
import { EDITS, type EditOp, whyNot } from "@/lib/edits";
import { inspectPicture, typedPicture } from "@/lib/image-file";
import { pollTask } from "@/lib/poll-task";
import { TOOL_ALLOWANCE } from "@/lib/pricing";
import type { ClientSample, TaskView } from "@/lib/types";

import { useTr, useT } from "@/components/locale-provider";

import { ResultFiles } from "./result-files";
import { SampleResult, SampleStrip, SampleWorking } from "./sample-stage";
import { useSession } from "./session-provider";
import { UploadNotice } from "./upload-notice";
import { StageEmpty, StageWorking, Workbench, type Phase as StagePhase } from "./workbench";

interface Picked {
  file: File;
  /** An address of the file on this device, for the preview and the comparison. Revoked when it is replaced. */
  url: string;
  width: number;
  height: number;
}

type Phase = "uploading" | "processing";

/** The short pause while an example "is made". */
const EXAMPLE_MS = 1800;

/**
 * A free tool for any picture: the visitor drops in a JPG, PNG or WebP, the server enlarges, enhances or cuts out it
 * (backend/app/services/edits.py), and the result comes back with its download links. No credits are spent: each use
 * counts against the account's daily allowance, a small one for everybody and a larger one once the account has
 * bought credits or a plan. The result is a design of its own and also reaches My files.
 *
 * It is laid out like a maker (workbench.tsx): the picture and the choices on one side, the result area on the other,
 * and on a phone the result area first. Before anything is made that area holds finished examples (`samples`, made
 * once with the live tool), so the visitor sees what the tool does without uploading a picture. They are not run:
 * nothing is sent and no use is counted.
 */
export function PictureTool({
  slug,
  ops,
  prompt,
  samples = [],
}: {
  slug: string;
  ops: EditOp[];
  prompt: string;
  samples?: ClientSample[];
}) {
  const tr = useTr();
  const t = useT();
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
  // How many edits were started; the workbench uses it to know when a new one begins.
  const [run, setRun] = useState(0);
  const [example, setExample] = useState<{ sample: ClientSample; status: "working" | "done" } | null>(null);
  const cancelled = useRef(false);
  const urlRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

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

  useEffect(() => {
    if (example?.status !== "working") return;
    const sample = example.sample;
    const timer = setTimeout(() => {
      setExample((current) => (current && current.sample === sample ? { sample, status: "done" } : current));
      trackEvent("example_done", { tool: slug, sample: sample.id });
    }, EXAMPLE_MS);
    return () => clearTimeout(timer);
  }, [example, slug]);

  function forget() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPicked(null);
    setResult(null);
    setError(null);
    setExample(null);
  }

  async function choose(file: File | undefined) {
    if (!file || phase) return;
    setError(null);
    setResult(null);
    setExample(null);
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
      setError({ message: e instanceof Error ? e.message : tr("This image could not be read."), quota: false });
    } finally {
      setReading(false);
    }
  }

  /** Shows a finished example: the edit it used is chosen, and after a moment the before / after appears. */
  function playExample(sample: ClientSample) {
    const used = sample.values.op as EditOp;
    if (ops.includes(used)) setOp(used);
    setError(null);
    setExample({ sample, status: "working" });
    trackEvent("example_play", { tool: slug, sample: sample.id });
  }

  /** From the example to the visitor's own picture: the file chooser opens (this runs inside the tap that allows it). */
  function makeOwn() {
    trackEvent("example_make_own", { tool: slug });
    if (window.matchMedia("(max-width: 1023px)").matches) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    fileRef.current?.click();
  }

  const quota = account?.tools;
  const usedUp = quota !== undefined && quota.remaining <= 0;
  const reason = picked ? whyNot(op, picked, t) : null;

  async function start() {
    if (!picked || phase) return;
    const current = picked;
    const params = { tool: slug, op };
    setError(null);
    setExample(null);
    setElapsed(0);
    setRun((n) => n + 1);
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
  const stagePhase: StagePhase = result ? "done" : phase === "uploading" ? "submitting" : phase === "processing" ? "processing" : "idle";

  const input = (
    <div ref={panelRef} className="panel scroll-mt-20 p-4 sm:p-5">
      {/* One file input for everything that asks for a picture, so the example's button can open it too. */}
      <input
        ref={fileRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="peer sr-only"
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {!picked ? (
        <label
          htmlFor={inputId}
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition peer-focus-visible:ring-2 peer-focus-visible:ring-ink-900 ${
            dragging ? "border-brand-500 bg-brand-50" : "border-ink-300 bg-white hover:border-ink-500"
          }`}
        >
          <span className="text-base font-semibold text-ink-900">{reading ? tr("Reading the image…") : prompt}</span>
          <span className="mt-1 text-sm text-ink-500">{tr("Drop it here or click. JPG, PNG or WebP, up to 12 MB.")}</span>
        </label>
      ) : (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={picked.url}
            alt={tr("The picture you chose")}
            className="checkerboard h-20 w-20 shrink-0 rounded-lg border border-ink-200 object-cover"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-950" title={picked.file.name}>
              {picked.file.name}
            </p>
            <p className="text-sm text-ink-500">
              {picked.width}×{picked.height} px
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="mt-0.5 text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800 disabled:opacity-50"
            >
              {tr("Choose another")}
            </button>
          </div>
        </div>
      )}

      {picked && (
        <div className="mt-4 space-y-4">
          {ops.length > 1 && (
            <div>
              <div role="radiogroup" aria-label={tr("What to do")} className="flex flex-wrap gap-2">
                {ops.map((item) => {
                  const why = whyNot(item, picked, t);
                  return (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      aria-checked={op === item}
                      disabled={busy || why !== null}
                      title={why ?? tr(EDITS[item].hint)}
                      onClick={() => setOp(item)}
                      className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        op === item
                          ? "border-ink-950 bg-ink-950 text-white"
                          : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                      }`}
                    >
                      {tr(EDITS[item].label)}
                    </button>
                  );
                })}
              </div>
              {ops.map((item) => {
                const why = whyNot(item, picked, t);
                return why ? (
                  <p key={item} className="mt-2 text-xs text-ink-500">
                    {tr(EDITS[item].label)}: {why}
                  </p>
                ) : null;
              })}
            </div>
          )}

          <div>
            <button
              type="button"
              disabled={!ready || busy || reason !== null || usedUp}
              onClick={() => void start()}
              className="btn-primary w-full sm:w-auto"
            >
              {busy ? `${tr(info.doing)}…` : tr(info.label)}
            </button>
            {reason && <p className="mt-2 text-sm text-brand-700">{reason}</p>}
            {!reason && <p className="mt-2 text-xs text-ink-500">{tr(info.hint)}</p>}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{error.message}</p>
          {error.quota && canBuy && (
            <p className="mt-1">
              <Link href="/pricing" className="font-semibold underline underline-offset-2">
                {tr("See credits and plans")}
              </Link>
            </p>
          )}
        </div>
      )}

      <UploadNotice />

      <p className={`mt-3 text-xs ${usedUp ? "font-medium text-brand-700" : "text-ink-500"}`}>
        {quota ? (
          quota.buyer ? (
            tr("{remaining} of {limit} uses left today", { remaining: quota.remaining, limit: quota.limit })
          ) : (
            tr("{remaining} of {limit} free uses left today", { remaining: quota.remaining, limit: quota.limit })
          )
        ) : (
          tr("{count} free uses a day", { count: TOOL_ALLOWANCE.free })
        )}
        {!quota?.buyer && canBuy && (
          <>
            {" · "}
            <Link href="/pricing" className="underline underline-offset-2 hover:text-ink-900">
              {tr("{count} with credits or a plan", { count: TOOL_ALLOWANCE.buyer })}
            </Link>
          </>
        )}
      </p>
    </div>
  );

  const output = result ? (
    <div className="panel space-y-4 p-4 sm:p-5">
      <ResultFiles key={result.task.task_id} task={result.task} source="tool" before={result.before} layout="dialog" />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
        <p className="text-sm text-ink-500">
          {tr("Also in")}{" "}
          <Link href="/history" className="font-medium text-brand-700 underline underline-offset-2">
            {tr("My files")}
          </Link>{" "}
          {tr("for a while.")}
        </p>
        <button
          type="button"
          onClick={() => {
            forget();
            fileRef.current?.click();
          }}
          className="btn-secondary !px-4 !py-2"
        >
          {tr("Do another picture")}
        </button>
      </div>
    </div>
  ) : phase && picked ? (
    <StageWorking
      ratio={`${picked.width} / ${picked.height}`}
      elapsed={elapsed}
      label={`${tr(info.doing)}…`}
      hint={
        op === "upscale4"
          ? tr("Can take up to a minute. Keep this page open.")
          : tr("Usually under half a minute. Keep this page open.")
      }
      backdrop={picked.url}
      expectedSeconds={op === "upscale4" ? 60 : 30}
    />
  ) : example?.status === "working" ? (
    <SampleWorking key={example.sample.id} sample={example.sample} ms={EXAMPLE_MS} note={tr("Free example, no use counted")} />
  ) : example ? (
    <SampleResult
      key={example.sample.id}
      sample={example.sample}
      onMakeOwn={makeOwn}
      onAnother={() => setExample(null)}
      note={tr("No use counted")}
      own={tr("Use my own picture")}
    />
  ) : picked ? (
    // On a phone this is not shown: the picture is already beside the button, so the button stays in reach.
    <div className="panel p-4 sm:p-5">
      <div className="checkerboard mx-auto flex w-fit max-w-full justify-center overflow-hidden rounded-xl border border-ink-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picked.url} alt={tr("The picture you chose")} className="block h-auto max-h-[50vh] w-auto max-w-full" />
      </div>
      <p className="mt-3 text-center text-xs text-ink-500">{tr("Press “{label}” to start.", { label: tr(info.label) })}</p>
    </div>
  ) : samples.length > 0 ? (
    <SampleStrip samples={samples} split note={tr("No upload needed")} onPlay={playExample} />
  ) : (
    <StageEmpty ratio="4 / 3" downloads={[]} />
  );

  return (
    <section aria-label={tr("Tool")} className="mt-6">
      <Workbench
        phase={stagePhase}
        run={run}
        input={input}
        output={output}
        showStage={samples.length > 0 && !picked}
        againLabel={ops.length > 1 ? tr("Change the option and run again") : null}
      />
    </section>
  );
}
