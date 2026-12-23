"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { trackEvent } from "@/lib/analytics";
import { cdn, ossResize } from "@/lib/cdn";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { plural } from "@/lib/i18n";
import { dataUrlToBlob, prepareUpload } from "@/lib/image-file";
import type { PinShare } from "@/lib/pinterest-save";
import { describeRefusal } from "@/lib/refusal";
import type { ClientSample, ClientScene, SceneField, TaskView } from "@/lib/types";

import { CreditsDialog, type PendingTask } from "./credits-dialog";
import { ColorInput } from "./color-input";
import { CreditsNudge } from "./credits-nudge";
import { FreeOffer } from "./free-offer";
import { useT } from "./locale-provider";
import { RefusalHelp } from "./refusal-help";
import { ResultFiles } from "./result-files";
import { SampleResult, SampleStrip, SampleWorking } from "./sample-stage";
import { Select } from "./select";
import { useSession } from "./session-provider";
import { UploadNotice } from "./upload-notice";
import { type Phase, StageEmpty, StageFailed, StageWorking, Workbench } from "./workbench";

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 6 * 60 * 1000;
/** How long a free example "is made" before it appears. */
const EXAMPLE_MS = 2200;

interface ImageState {
  preview: string;
  url: string | null;
  uploading: boolean;
  /** The photo of a free example, shown in the form as a stand-in. It was never uploaded and cannot be sent. */
  sample?: boolean;
}

/** What the form keeps while the visitor is on the payment page (see checkout-draft.ts). */
interface SceneDraft {
  values: Record<string, string>;
  madeWith?: string;
  /** The links of the photos that were already uploaded, by field. The server holds the photos. */
  images: Record<string, string>;
  /** The finished design that was on screen. */
  taskId?: string;
}

function initialValues(scene: ClientScene): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of scene.fields) {
    if (field.type === "select") values[field.key] = field.default ?? field.options?.[0]?.value ?? "";
    else if (field.type !== "image") values[field.key] = "";
  }
  return values;
}

function matches(when: Record<string, string | string[]> | undefined, values: Record<string, string>) {
  if (!when) return true;
  return Object.entries(when).every(([key, expected]) =>
    (Array.isArray(expected) ? expected : [expected]).includes(values[key]),
  );
}

const inputClass = "field";

/** Pages of the maker's looks, by option value, so a pin saved from a result can link to the page of its look. */
export interface StyleLinks {
  field: string;
  paths: Record<string, string>;
}

export function SceneGenerator({
  scene,
  styleLinks,
  samples = [],
  pagePath,
}: {
  scene: ClientScene;
  styleLinks?: StyleLinks;
  /** The page of the maker, which a pin saved from a result links to (default: the English page). */
  pagePath?: string;
  /** Finished examples to play back for free (see lib/samples.ts). Without any, the result area starts empty. */
  samples?: ClientSample[];
}) {
  const t = useT();
  const { account, ready, setAccount, refresh } = useSession();
  const [values, setValues] = useState(() => initialValues(scene));
  // The free example on show: "working" for a moment, then "done". It is never a real design and uses no credits.
  const [example, setExample] = useState<{ sample: ClientSample; status: "working" | "done" } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // The look that was chosen when the design was started; the form may change while the result is on screen.
  const [madeWith, setMadeWith] = useState<string | undefined>();
  const [images, setImages] = useState<Record<string, ImageState>>({});
  const [phase, setPhase] = useState<Phase>("idle");
  // How many designs were started; the workbench uses it to know when a new one begins.
  const [run, setRun] = useState(0);
  // The window that sells credits when Create is pressed without enough of them.
  const [payOpen, setPayOpen] = useState(false);
  // Where the credits window was opened from, for analytics: pressing Create or one of the nudges.
  const [paySource, setPaySource] = useState("scene");
  const [error, setError] = useState<string | null>(null);
  // The last request was stopped by the safety check: show how to ask for a second look.
  const [appeal, setAppeal] = useState<{ requestId?: string } | null>(null);
  const [task, setTask] = useState<TaskView | null>(null);
  // The last attempt failed and its credits came back, so trying again is safe.
  const [refunded, setRefunded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== "processing") return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (example?.status !== "working") return;
    const sample = example.sample;
    const timer = setTimeout(() => {
      setExample((current) => (current && current.sample === sample ? { sample, status: "done" } : current));
      trackEvent("example_done", { scene: scene.slug, style: sample.values.style });
    }, EXAMPLE_MS);
    return () => clearTimeout(timer);
  }, [example, scene.slug]);

  // Paying happens on Waffo's page in this tab. The settings, the uploaded photos and the finished design go with the
  // visitor and come back if the page is loaded again; when the browser keeps the page, nothing is needed.
  useCheckoutDraft<SceneDraft>(
    "scene",
    () => {
      const kept: Record<string, string> = {};
      for (const [key, image] of Object.entries(images)) if (image.url) kept[key] = image.url;
      return { values, madeWith, images: kept, taskId: phase === "done" && task ? task.task_id : undefined };
    },
    (draft) => {
      setValues((current) => {
        const next = { ...current };
        for (const field of scene.fields) {
          const saved = draft.values?.[field.key];
          if (typeof saved !== "string" || field.type === "image") continue;
          // A saved choice that is no longer on offer is dropped.
          if (field.type === "select" && !field.options?.some((option) => option.value === saved)) continue;
          next[field.key] = saved;
        }
        return next;
      });
      const restored: Record<string, ImageState> = {};
      for (const field of scene.fields) {
        const url = draft.images?.[field.key];
        if (field.type === "image" && typeof url === "string") restored[field.key] = { preview: url, url, uploading: false };
      }
      setImages(restored);
      if (draft.madeWith) setMadeWith(draft.madeWith);
      if (draft.taskId) {
        void api.task(draft.taskId).then((res) => {
          if (cancelled.current || res.code !== 200 || res.data?.status !== "done") return;
          setTask(res.data);
          setRun((n) => n + 1);
          setPhase("done");
        });
      }
    },
  );

  const outputs = useMemo(() => scene.outputs.filter((o) => matches(o.when, values)), [scene.outputs, values]);
  const uploading = Object.values(images).some((img) => img.uploading);
  const outOfCredits = ready && account !== null && account.credits < scene.cost;
  const busy = phase === "submitting" || phase === "processing";
  // Someone who has never bought anything only has free credits: the number of designs those still cover.
  const freeDesigns = ready && account?.tools && !account.tools.buyer ? Math.floor(account.credits / scene.cost) : 0;
  const photoKey = scene.fields.find((field) => field.type === "image")?.key;
  // The box a photo is being dragged over, by field.
  const [dragging, setDragging] = useState<string | null>(null);

  // The free credits are used up: the visitor can no longer create anything.
  useEffect(() => {
    if (outOfCredits) trackEvent("credits_exhausted", { scene: scene.slug });
  }, [outOfCredits, scene.slug]);

  /** Parameters shared by the events of one generation. `style` is only set for makers that have a style field. */
  function eventParams(extra: Record<string, string | number | boolean> = {}) {
    return { scene: scene.slug, style: values.style || undefined, ...extra };
  }

  async function onPickImage(field: SceneField, file: File | undefined, method: "choose" | "drop" | "paste") {
    if (!file) return;
    setError(null);
    let dataUrl: string;
    try {
      dataUrl = await prepareUpload(file);
    } catch (e) {
      setError((e as Error).message);
      trackEvent("image_upload", { scene: scene.slug, result: "invalid_file", method });
      return;
    }
    setImages((prev) => ({ ...prev, [field.key]: { preview: dataUrl, url: null, uploading: true } }));
    // The session starts when the browser is idle; make sure it exists before the first upload.
    if (!ready) await refresh();
    const res = await api.uploadFile(await dataUrlToBlob(dataUrl));
    setImages((prev) => ({
      ...prev,
      [field.key]: { preview: dataUrl, url: res.code === 200 && res.data ? res.data.url : null, uploading: false },
    }));
    if (res.code !== 200) setError(res.message);
    trackEvent("image_upload", { scene: scene.slug, result: res.code === 200 ? "success" : "error", method });
  }

  // A picture pasted anywhere on the page goes into the photo field. Pasting text works as usual.
  const pasteImage = useRef<(file: File) => void>(() => {});
  useEffect(() => {
    pasteImage.current = (file) => {
      const field = scene.fields.find((entry) => entry.key === photoKey);
      if (field && !busy) void onPickImage(field, file, "paste");
    };
  });
  useEffect(() => {
    if (!photoKey) return;
    const onPaste = (event: ClipboardEvent) => {
      // A window on top of the page (credits, watermark) is not the form.
      if (document.querySelector("dialog[open]")) return;
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"));
      if (!file) return;
      event.preventDefault();
      pasteImage.current(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [photoKey]);

  async function poll(taskId: string, startedAt: number) {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (!cancelled.current && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const res = await api.task(taskId);
      if (res.code !== 200 || !res.data) continue;
      if (res.data.status === "done") {
        setTask(res.data);
        setPhase("done");
        trackEvent(
          "generate_success",
          eventParams({ duration_s: Math.round((Date.now() - startedAt) / 1000), file_count: res.data.files.length }),
        );
        return;
      }
      if (res.data.status === "failed") {
        setError(res.data.error);
        setRefunded(true);
        setPhase("failed");
        trackEvent("generate_fail", eventParams({ reason: res.data.error_code ?? "task_failed" }));
        await refresh();
        return;
      }
    }
    if (!cancelled.current) {
      setError(t("gen.timeout"));
      setPhase("failed");
      trackEvent("generate_fail", eventParams({ reason: "timeout" }));
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    void start();
  }

  function openCredits(source: string) {
    setPaySource(source);
    setPayOpen(true);
  }

  /**
   * Plays a free example: the form takes the example's settings (and its photo, as a stand-in), and after a short
   * moment the finished picture appears. Nothing is sent to the server and no credits are used.
   */
  function playExample(sample: ClientSample) {
    setError(null);
    setAppeal(null);
    setValues((current) => {
      const next = { ...current };
      for (const field of scene.fields) {
        if (field.type === "image") continue;
        const value = sample.values[field.key];
        if (value !== undefined) next[field.key] = value;
        // What the example leaves out goes back to how the form opens, so the form and the picture belong together.
        else next[field.key] = field.type === "select" ? (field.default ?? field.options?.[0]?.value ?? "") : "";
      }
      return next;
    });
    const photoField = scene.fields.find((field) => field.type === "image");
    if (photoField && sample.photo) {
      // Only a small copy: the form shows it as a thumbnail.
      const stand = { preview: ossResize(cdn(sample.photo.url), 200), url: null, uploading: false, sample: true };
      // A photo the visitor added themselves stays.
      setImages((prev) => (prev[photoField.key] && !prev[photoField.key].sample ? prev : { ...prev, [photoField.key]: stand }));
    }
    setExample({ sample, status: "working" });
    trackEvent("example_play", { scene: scene.slug, style: sample.values.style });
  }

  /**
   * From the finished example to the visitor's own. A maker that starts from a photo opens the file chooser right
   * away (this runs inside the tap, which is what lets a browser open it); the others take the visitor to the first
   * thing to type. On a phone the form is below the picture, so it is brought up as well.
   */
  function makeOwn() {
    trackEvent("example_make_own", { scene: scene.slug, style: example?.sample.values.style });
    const photoField = example?.sample.photo ? scene.fields.find((field) => field.type === "image") : undefined;
    const phone = window.matchMedia("(max-width: 1023px)").matches;
    if (phone) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (photoField) {
      document.getElementById(`f-${photoField.key}`)?.click();
      return;
    }
    if (phone) return;
    const firstText = scene.fields.find((field) => field.type === "text" || field.type === "textarea");
    if (firstText) document.getElementById(`f-${firstText.key}`)?.focus({ preventScroll: true });
  }

  async function start() {
    setError(null);
    setAppeal(null);

    const imageUrls: Record<string, string> = {};
    for (const field of scene.fields) {
      if (field.type !== "image") continue;
      const img = images[field.key];
      if (img?.url) imageUrls[field.key] = img.url;
      else if (field.required) {
        setError(img?.sample ? t("gen.sampleOwn") : t("gen.addPhoto", { label: field.label }));
        return;
      }
    }

    // Not enough credits: the form stays exactly as it is and the credits window opens on top of it.
    if (outOfCredits) {
      openCredits("scene");
      return;
    }

    setExample(null);
    setTask(null);
    setRefunded(false);
    setMadeWith(styleLinks ? values[styleLinks.field] : undefined);
    setRun((n) => n + 1);
    setPhase("submitting");
    trackEvent("generate_submit", eventParams({ cost: scene.cost, retry: refunded }));
    const startedAt = Date.now();
    const res = await api.generate(scene.slug, values, imageUrls);
    if (res.code !== 200 || !res.data) {
      setError(res.message);
      setPhase("idle");
      // A request the safety check or the pause stopped is `generate_blocked`, not a failure (see lib/refusal.ts).
      const refusal = describeRefusal(res.code, res.data);
      if (refusal.appealable) setAppeal({ requestId: refusal.requestId });
      trackEvent(refusal.event, eventParams({ reason: refusal.reason }));
      if (res.code === 402) await refresh();
      return;
    }
    setAccount(res.data.account);
    setElapsed(0);
    setPhase("processing");
    await poll(res.data.task_id, startedAt);
  }

  const madeWithOption = madeWith
    ? scene.fields.find((f) => f.key === styleLinks?.field)?.options?.find((o) => o.value === madeWith)
    : undefined;
  const share: PinShare = {
    sceneName: scene.name,
    summary: scene.summary,
    path: (madeWith && styleLinks?.paths[madeWith]) || pagePath || `/create/${scene.slug}`,
    styleLabel: madeWithOption?.label,
  };

  const downloads = outputs.map((o) => o.label);
  const fileLabels = useMemo(() => Object.fromEntries(scene.outputs.map((o) => [o.id, o.label])), [scene.outputs]);

  const pending: PendingTask = {
    title: scene.name,
    image: Object.values(images).find((img) => img.preview)?.preview,
    details: scene.fields
      .filter((field) => field.type !== "image" && values[field.key])
      .map((field) => {
        // A choice reads as its name, what the visitor typed as a quote.
        const chosen = field.options?.find((option) => option.value === values[field.key])?.label;
        return chosen ?? `“${values[field.key].replace(/\s+/g, " ").slice(0, 70)}”`;
      })
      .slice(0, 3),
    downloads,
    cost: scene.cost,
  };

  return (
    <>
      <Workbench
        phase={phase}
        run={run}
        input={
          <div className="panel p-5 sm:p-6">
            <form ref={formRef} onSubmit={onSubmit} className="scroll-mt-20 space-y-4">
              {outOfCredits && !busy && phase !== "done" && (
                <CreditsNudge
                  placement="form"
                  source="scene"
                  credits={account?.credits ?? 0}
                  onOpen={() => openCredits("scene_nudge")}
                />
              )}
              {freeDesigns > 0 && !busy && phase !== "done" && (
                <FreeOffer scene={scene.slug} designs={freeDesigns} fromPhoto={Boolean(photoKey)} />
              )}
              {scene.fields.map((field) => (
                <div key={field.key}>
                  <label
                    id={`l-${field.key}`}
                    htmlFor={field.type === "select" ? undefined : `f-${field.key}`}
                    className="mb-1 block text-sm font-medium text-ink-900"
                  >
                    {field.label}
                    {field.required && field.type !== "select" && <span className="text-brand-700"> *</span>}
                  </label>
                  {field.type === "image" ? (
                    <>
                      <label
                        htmlFor={`f-${field.key}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(field.key);
                        }}
                        onDragLeave={() => setDragging(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragging(null);
                          if (!busy) void onPickImage(field, e.dataTransfer.files[0], "drop");
                        }}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-3 ${
                          dragging === field.key ? "border-brand-500 bg-brand-50" : "border-ink-300 bg-ink-50 hover:border-ink-500"
                        }`}
                      >
                        {images[field.key] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={images[field.key].preview} alt="" className="h-16 w-16 rounded-md object-cover" />
                        ) : (
                          <span className="flex h-16 w-16 items-center justify-center rounded-md bg-white text-2xl text-ink-500">
                            +
                          </span>
                        )}
                        <span className="text-sm text-ink-700">
                          {images[field.key]?.uploading
                            ? t("gen.uploading")
                            : images[field.key]?.sample
                              ? t("gen.sampleTap")
                              : images[field.key]
                                ? t("gen.replace")
                                : t("gen.upload")}
                          {!images[field.key] && <span className="hidden text-xs text-ink-500 lg:block">{t("gen.dropHint")}</span>}
                        </span>
                        <input
                          id={`f-${field.key}`}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => onPickImage(field, e.target.files?.[0], "choose")}
                        />
                      </label>
                      <UploadNotice />
                    </>
                  ) : field.type === "select" ? (
                    <Select
                      id={`f-${field.key}`}
                      labelledBy={`l-${field.key}`}
                      options={field.options ?? []}
                      value={values[field.key]}
                      onChange={(value) => setValues((v) => ({ ...v, [field.key]: value }))}
                    />
                  ) : field.type === "textarea" ? (
                    <textarea
                      id={`f-${field.key}`}
                      className={inputClass}
                      rows={field.rows ?? 3}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
                      required={field.required}
                      value={values[field.key]}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                    />
                  ) : field.picker === "color" ? (
                    <ColorInput
                      id={`f-${field.key}`}
                      pickLabel={t("gen.pickColor")}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
                      required={field.required}
                      value={values[field.key]}
                      onChange={(value) => setValues((v) => ({ ...v, [field.key]: value }))}
                    />
                  ) : (
                    <input
                      id={`f-${field.key}`}
                      className={inputClass}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
                      required={field.required}
                      value={values[field.key]}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                    />
                  )}
                  {field.help && <p className="mt-1 text-xs text-ink-500">{field.help}</p>}
                </div>
              ))}

              {error && <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{error}</p>}
              {appeal && <RefusalHelp requestId={appeal.requestId} />}

              <button
                type="submit"
                disabled={!ready || busy || uploading}
                className={`${phase === "done" ? "btn-secondary" : "btn-primary"} w-full`}
              >
                {phase === "submitting"
                  ? t("gen.starting")
                  : phase === "processing"
                    ? t("gen.designing", { n: elapsed })
                    : t(freeDesigns > 0 ? "gen.buttonFree" : "gen.button", {
                        action: refunded && phase === "failed" ? t("gen.retry") : phase === "done" ? t("gen.another") : t("gen.create"),
                        credits: plural(t, "credits", scene.cost),
                      })}
              </button>
              {/* On a phone the examples above the form do not list the files, so they are named here. */}
              {!busy && outputs.length > 0 && (
                <p className="text-xs leading-relaxed text-ink-500 lg:hidden">
                  {t("gen.downloads", { list: outputs.map((o) => o.label).join(" · ") })}
                </p>
              )}
            </form>
          </div>
        }
        output={
          phase === "done" && task ? (
            <>
              <ResultFiles key={task.task_id} task={task} source="generator" share={share} fileLabels={fileLabels} />
              {/* A watermarked design has its own offer (the same packs, one step from the picture), so only one is shown. */}
              {outOfCredits && !task.watermarked && (
                <div className="mt-4">
                  <CreditsNudge
                    placement="result"
                    source="scene"
                    credits={account?.credits ?? 0}
                    onOpen={() => openCredits("scene_result")}
                  />
                </div>
              )}
            </>
          ) : phase === "submitting" || phase === "processing" ? (
            <StageWorking
              ratio="4 / 3"
              elapsed={elapsed}
              label={t("gen.workingLabel")}
              expectedSeconds={40}
              hint={t("gen.workingHint")}
              backdrop={Object.values(images)[0]?.preview}
            />
          ) : phase === "failed" ? (
            <StageFailed refunded={refunded} />
          ) : example?.status === "working" ? (
            <SampleWorking key={example.sample.id} sample={example.sample} ms={EXAMPLE_MS} />
          ) : example ? (
            <SampleResult
              key={example.sample.id}
              sample={example.sample}
              onMakeOwn={makeOwn}
              onAnother={() => setExample(null)}
            />
          ) : samples.length > 0 ? (
            <SampleStrip samples={samples} downloads={downloads} onPlay={playExample} />
          ) : (
            <StageEmpty ratio="4 / 3" downloads={downloads} />
          )
        }
        showStage={samples.length > 0}
      />
      <CreditsDialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        source={paySource}
        task={pending}
        enough={!outOfCredits}
        onCreate={() => {
          setPayOpen(false);
          void start();
        }}
      />
    </>
  );
}
