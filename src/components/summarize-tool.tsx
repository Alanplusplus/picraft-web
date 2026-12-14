"use client";

import Link from "@/components/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { cdn } from "@/lib/cdn";
import { usePacks } from "@/lib/checkout";
import { EDITS, whyNot } from "@/lib/edits";
import { msg } from "@/lib/i18n";
import { inspectPicture, typedPicture } from "@/lib/image-file";
import { pollTask } from "@/lib/poll-task";
import { TOOL_ALLOWANCE } from "@/lib/pricing";
import type { ReadingSample, TaskText } from "@/lib/types";

import { useLocale, useT, useTr } from "@/components/locale-provider";

import { TileStrip } from "./sample-stage";
import { Select } from "./select";
import { useSession } from "./session-provider";
import { UploadNotice } from "./upload-notice";
import { StageWorking, Workbench, type Phase as StagePhase } from "./workbench";

type Style = TaskText["style"];
type Phase = "uploading" | "processing";

const STYLES: { value: Style; label: string }[] = [
  { value: "short", label: msg("Short summary") },
  { value: "points", label: msg("Key points") },
  { value: "detailed", label: msg("Detailed summary") },
];

/** The languages of the summary, in their own names (a language picker shows each in its own). "auto" is the picture's. */
const LANGUAGES: { value: string; label: string | null }[] = [
  { value: "auto", label: null },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "ja", label: "日本語" },
];

/** Kept in step with TASK_TIMEOUT / the model's own time limit: the model answers in a few seconds. */
const POLL_MS = 1000;
const GIVE_UP_MS = 150_000;

interface Picked {
  file: File;
  /** An address of the file on this device, for the preview. Revoked when it is replaced. */
  url: string;
  width: number;
  height: number;
}

/** What is shown on the result side: the words, the picture they were read from, and whether it is an example. */
interface Shown {
  reading: TaskText;
  picture: { url: string; alt: string };
  /** The language the summary is written in, when it is known (for the `lang` attribute). */
  summaryLanguage: string;
  example: boolean;
}

function languageName(code: string, locale: string): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? null;
  } catch {
    return null;
  }
}

/** The summary and the key points as one piece of plain text, for the clipboard and the file. */
function summaryText(reading: TaskText): string {
  return [reading.summary, ...reading.points.map((point) => `- ${point}`)].filter(Boolean).join("\n");
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // An address without a secure connection has no clipboard API: the old way still works from a tap.
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

function saveTextFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** One tile of the examples: the top of the picture, where the heading is. */
function ReadingTile({ sample, eager }: { sample: ReadingSample; eager: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cdn(sample.thumb)}
      alt={sample.alt}
      width={360}
      height={Math.round((360 * sample.height) / sample.width)}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className="absolute inset-0 h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.03]"
    />
  );
}

const SMALL_BUTTON =
  "rounded-md border border-ink-300 bg-white px-2.5 py-1 text-xs font-medium text-ink-800 transition hover:border-ink-500";

/**
 * The result of reading a picture: the summary, the key points when they were asked for, and the text as it is written in
 * the picture, each with the buttons to take it away. It is shown for the visitor's own picture and for an example.
 */
function ReadingResult({
  shown,
  note,
  actions,
}: {
  shown: Shown;
  note?: string;
  actions: ReactNode;
}) {
  const tr = useTr();
  const t = useT();
  const locale = useLocale();
  const [copied, setCopied] = useState<"summary" | "text" | null>(null);
  const { reading, picture } = shown;
  const language = languageName(reading.language, locale);

  async function copy(which: "summary" | "text") {
    const done = await copyToClipboard(which === "summary" ? summaryText(reading) : reading.text);
    if (!done) return;
    setCopied(which);
    setTimeout(() => setCopied((current) => (current === which ? null : current)), 1800);
  }

  function download() {
    const parts = [`${tr("Summary")}\n${summaryText(reading)}`, `${tr("Text in the picture")}\n${reading.text}`];
    saveTextFile("picraft-image-text.txt", parts.join("\n\n"));
    trackEvent("tool_download", { tool: "summarize-text-from-image", format: "txt" });
  }

  return (
    <div className="panel space-y-5 p-4 sm:p-5" aria-live="polite">
      {shown.example && (
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{t("sample.badge")}</span>
          <span className="text-xs text-ink-500">{note}</span>
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={picture.url}
          alt={picture.alt}
          className="h-14 w-14 shrink-0 rounded-lg border border-ink-200 bg-ink-100 object-contain"
        />
        <p className="min-w-0 text-sm text-ink-600">
          {language ? tr("Language of the text: {language}", { language }) : tr("Text read from your picture")}
        </p>
      </div>

      <section aria-labelledby="reading-summary">
        <div className="flex items-center justify-between gap-2">
          <h2 id="reading-summary" className="text-sm font-semibold text-ink-950">
            {tr("Summary")}
          </h2>
          <button type="button" onClick={() => void copy("summary")} className={SMALL_BUTTON}>
            {copied === "summary" ? tr("Copied") : tr("Copy summary")}
          </button>
        </div>
        <p lang={shown.summaryLanguage || undefined} className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-900">
          {reading.summary}
        </p>
        {reading.points.length > 0 && (
          <ul lang={shown.summaryLanguage || undefined} className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-900 marker:text-brand-600">
            {reading.points.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reading-text">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="reading-text" className="text-sm font-semibold text-ink-950">
            {tr("Text in the picture")}
          </h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => void copy("text")} className={SMALL_BUTTON}>
              {copied === "text" ? tr("Copied") : tr("Copy text")}
            </button>
            <button type="button" onClick={download} className={SMALL_BUTTON}>
              {tr("Download as .txt")}
            </button>
          </div>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="reading-text"
          lang={reading.language || undefined}
          className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm leading-relaxed text-ink-900"
        >
          {reading.text}
        </div>
      </section>

      <p className="text-xs leading-relaxed text-ink-500">
        {tr("An AI reads the text and can make mistakes. Check names and numbers against the picture.")}
      </p>

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-ink-100 pt-4 text-sm">
        <Link href="/create/translate-text-in-image" className="font-medium text-brand-700 underline underline-offset-2">
          {tr("Translate the text in the picture")}
        </Link>
        <Link href="/create/edit-text-in-image" className="font-medium text-brand-700 underline underline-offset-2">
          {tr("Edit the text in the picture")}
        </Link>
      </div>

      {actions}
    </div>
  );
}

/**
 * A free tool for reading a picture: the visitor drops in a screenshot, a photo of a page or a slide, the server reads the
 * text and writes a summary (backend/app/services/vision_text.py), and the words come back on the page. No credits are
 * spent: each use counts against the daily allowance, a small one for everybody and a larger one once the account has
 * bought credits or a plan. The result is text, not a file: it is not listed in My files, and the picture is deleted as
 * soon as it has been read.
 *
 * It is laid out like the other picture tools (workbench.tsx): the picture and the choices on one side, the result on the
 * other. Before anything is read that side holds examples (`samples`, made once with the live tool): tapping one shows
 * what the tool gives, with nothing sent and no use counted.
 */
export function SummarizeTool({
  slug,
  prompt,
  samples = [],
}: {
  slug: string;
  prompt: string;
  samples?: ReadingSample[];
}) {
  const tr = useTr();
  const t = useT();
  const { account, ready, setAccount, refresh } = useSession();
  const { enabled: canBuy } = usePacks();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [style, setStyle] = useState<Style>("short");
  const [language, setLanguage] = useState("auto");
  const [phase, setPhase] = useState<Phase | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<{ message: string; quota: boolean } | null>(null);
  const [result, setResult] = useState<Shown | null>(null);
  const [example, setExample] = useState<ReadingSample | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  // How many readings were started; the workbench uses it to know when a new one begins.
  const [run, setRun] = useState(0);
  const cancelled = useRef(false);
  const urlRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const languageId = useId();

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
    setExample(null);
  }

  async function choose(file: File | undefined) {
    if (!file || phase) return;
    setError(null);
    setResult(null);
    setExample(null);
    setInspecting(true);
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
      setInspecting(false);
    }
  }

  function playExample(sample: ReadingSample) {
    setError(null);
    setExample(sample);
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
  const reason = picked ? whyNot("summarize", picked, t) : null;

  async function start() {
    if (!picked || phase) return;
    const current = picked;
    const options = { style, language };
    const params = { tool: slug, op: "summarize", style, language };
    setError(null);
    setExample(null);
    setResult(null);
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

    const started = await api.editUpload("summarize", uploaded.data.url, options);
    if (cancelled.current) return;
    if (started.code !== 200 || !started.data) {
      fail(started.message, started.code === 429 ? "quota" : "rejected", started.code === 429);
      if (started.code === 429) await refresh();
      return;
    }
    setAccount(started.data.account);
    setPhase("processing");

    const outcome = await pollTask(started.data.task_id, () => cancelled.current, {
      intervalMs: POLL_MS,
      timeoutMs: GIVE_UP_MS,
      timeoutError: tr("This is taking longer than usual. Please try again."),
    });
    if (cancelled.current) return;
    setPhase(null);
    if (!("task" in outcome) || !outcome.task.text) {
      setError({
        message: "error" in outcome ? outcome.error : tr("Nothing came back this time. Please try again."),
        quota: false,
      });
      trackEvent("tool_fail", { ...params, reason: "failed" });
      await refresh(); // a failed reading does not count toward the allowance
      return;
    }
    trackEvent("tool_success", params);
    const text = outcome.task.text;
    setResult({
      reading: text,
      picture: { url: current.url, alt: tr("The picture you chose") },
      summaryLanguage: language === "auto" ? text.language : language,
      example: false,
    });
    await refresh();
  }

  const busy = phase !== null;
  const info = EDITS.summarize;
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
          <span className="text-base font-semibold text-ink-900">{inspecting ? tr("Reading the image…") : prompt}</span>
          <span className="mt-1 text-sm text-ink-500">{tr("Drop it here or click. JPG, PNG or WebP, up to 12 MB.")}</span>
        </label>
      ) : (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={picked.url}
            alt={tr("The picture you chose")}
            className="h-20 w-20 shrink-0 rounded-lg border border-ink-200 bg-ink-100 object-contain"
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
          <div>
            <p id={`${inputId}-style`} className="text-sm font-medium text-ink-900">
              {tr("Summary style")}
            </p>
            <div role="radiogroup" aria-labelledby={`${inputId}-style`} className="mt-2 flex flex-wrap gap-2">
              {STYLES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={style === item.value}
                  disabled={busy}
                  onClick={() => setStyle(item.value)}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    style === item.value
                      ? "border-ink-950 bg-ink-950 text-white"
                      : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                  }`}
                >
                  {tr(item.label)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p id={languageId} className="text-sm font-medium text-ink-900">
              {tr("Summary language")}
            </p>
            <div className="mt-2">
              <Select
                id={`${languageId}-select`}
                labelledBy={languageId}
                value={language}
                disabled={busy}
                onChange={setLanguage}
                options={LANGUAGES.map((item) => ({
                  value: item.value,
                  label: item.label ?? tr("Same language as the picture"),
                }))}
              />
            </div>
          </div>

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
    <ReadingResult
      shown={result}
      actions={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-500">{tr("Not saved in My files: copy or download what you need.")}</p>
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
      }
    />
  ) : phase && picked ? (
    <StageWorking
      ratio={`${picked.width} / ${picked.height}`}
      elapsed={elapsed}
      label={`${tr(info.doing)}…`}
      hint={tr("Usually a few seconds. Keep this page open.")}
      backdrop={picked.url}
      expectedSeconds={12}
    />
  ) : example ? (
    <ReadingResult
      key={example.id}
      shown={{
        reading: { style: example.style, ...example.result },
        picture: { url: cdn(example.picture), alt: example.alt },
        summaryLanguage: example.summaryLanguage ?? example.result.language,
        example: true,
      }}
      note={tr("No use counted")}
      actions={
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={makeOwn} className="btn-primary flex-1">
            {tr("Use my own picture")}
          </button>
          <button type="button" onClick={() => setExample(null)} className="btn-secondary">
            {t("sample.another")}
          </button>
        </div>
      }
    />
  ) : picked ? (
    // On a phone this is not shown: the picture is already beside the button, so the button stays in reach.
    <div className="panel p-4 sm:p-5">
      <div className="mx-auto flex w-fit max-w-full justify-center overflow-hidden rounded-xl border border-ink-200 bg-ink-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picked.url} alt={tr("The picture you chose")} className="block h-auto max-h-[50vh] w-auto max-w-full" />
      </div>
      <p className="mt-3 text-center text-xs text-ink-500">{tr("Press “{label}” to start.", { label: tr(info.label) })}</p>
    </div>
  ) : (
    <TileStrip
      ratio={1.2}
      cols={3}
      note={tr("No upload needed")}
      onPick={(id) => {
        const sample = samples.find((item) => item.id === id);
        if (sample) playExample(sample);
      }}
      tiles={samples.map((sample, index) => ({
        id: sample.id,
        label: sample.label,
        content: <ReadingTile sample={sample} eager={index < 3} />,
      }))}
    />
  );

  return (
    <section aria-label={tr("Tool")} className="mt-6">
      <Workbench
        phase={stagePhase}
        run={run}
        input={input}
        output={output}
        showStage={samples.length > 0 && !picked}
        againLabel={tr("Change the option and run again")}
      />
    </section>
  );
}
