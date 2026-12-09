"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useTr } from "@/components/locale-provider";
import { FIX_COST, FIX_LANGUAGES, FIX_TARGET_MAX, FIX_TEXT_MAX, FIXES, type FixKind } from "@/lib/edits";

const INPUT = "field";
const HEX = /^#[0-9a-fA-F]{6}$/;

/** The short fields of one kind of fix. Each key is one the backend's `fixes.build` reads (backend/app/services/fixes.py). */
function FixForm({
  kind,
  watermarked,
  onSubmit,
  onClose,
}: {
  kind: FixKind;
  watermarked: boolean;
  onSubmit: (fields: Record<string, string>) => void;
  onClose: () => void;
}) {
  const tr = useTr();
  const id = useId();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [language, setLanguage] = useState(FIX_LANGUAGES[0].value);
  const [target, setTarget] = useState("");
  const [color, setColor] = useState("#2563eb");

  const fields: Record<string, string> =
    kind === "text"
      ? { from: from.trim(), to: to.trim() }
      : kind === "translate"
        ? { language }
        : kind === "recolor"
          ? { target: target.trim(), color: color.toLowerCase() }
          : { target: target.trim() };

  const problem =
    kind === "text"
      ? !fields.from || !fields.to
        ? tr("Fill in both.")
        : fields.from === fields.to
          ? tr("The new text is the same as the old one.")
          : null
      : kind === "recolor"
        ? !fields.target
          ? tr("Say what to recolor.")
          : !HEX.test(color)
            ? tr("Pick a color.")
            : null
        : kind === "remove"
          ? !fields.target
            ? tr("Say what to remove.")
            : null
          : null;

  const creditsLabel = (count: number) =>
    count === 1 ? tr("{count} credit", { count }) : tr("{count} credits", { count });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!problem) onSubmit(fields);
      }}
      className="mt-4 space-y-4"
    >
      {kind === "text" && (
        <>
          <div>
            <label htmlFor={`${id}-from`} className="mb-1 block text-sm font-medium text-ink-900">
              {tr("What it says now")}
            </label>
            <input
              id={`${id}-from`}
              className={INPUT}
              maxLength={FIX_TEXT_MAX}
              placeholder={tr("e.g. Spring Fair")}
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              autoFocus
            />
            <p className="mt-1 text-xs text-ink-500">{tr("The words as they appear in the design, letter for letter.")}</p>
          </div>
          <div>
            <label htmlFor={`${id}-to`} className="mb-1 block text-sm font-medium text-ink-900">
              {tr("What it should say")}
            </label>
            <input
              id={`${id}-to`}
              className={INPUT}
              maxLength={FIX_TEXT_MAX}
              placeholder={tr("e.g. Summer Fair")}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
        </>
      )}

      {kind === "translate" && (
        <div>
          <p id={`${id}-language`} className="mb-1.5 text-sm font-medium text-ink-900">
            {tr("Translate everything into")}
          </p>
          <div role="radiogroup" aria-labelledby={`${id}-language`} className="flex flex-wrap gap-2">
            {FIX_LANGUAGES.map((item) => (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={language === item.value}
                onClick={() => setLanguage(item.value)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  language === item.value
                    ? "border-ink-950 bg-ink-950 text-white"
                    : "border-ink-300 bg-white text-ink-800 hover:border-ink-500"
                }`}
              >
                {tr(item.label)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-500">
            {tr("Names, phone numbers, email and web addresses stay as they are. Languages in Latin letters only for now.")}
          </p>
        </div>
      )}

      {(kind === "recolor" || kind === "remove") && (
        <div>
          <label htmlFor={`${id}-target`} className="mb-1 block text-sm font-medium text-ink-900">
            {kind === "recolor" ? tr("What to recolor") : tr("What to remove")}
          </label>
          <input
            id={`${id}-target`}
            className={INPUT}
            maxLength={FIX_TARGET_MAX}
            placeholder={
              kind === "recolor" ? tr("e.g. the title text, the background") : tr("e.g. the bicycle, the small logo")
            }
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            autoFocus
          />
        </div>
      )}

      {kind === "recolor" && (
        <div>
          <label htmlFor={`${id}-color`} className="mb-1 block text-sm font-medium text-ink-900">
            {tr("New color")}
          </label>
          <div className="flex items-center gap-3">
            <input
              id={`${id}-color`}
              type="color"
              value={HEX.test(color) ? color : "#2563eb"}
              onChange={(event) => setColor(event.target.value)}
              className="h-10 w-14 cursor-pointer rounded-lg border border-ink-300 bg-white p-1"
            />
            <input
              aria-label={tr("Color as a hex code")}
              className={`${INPUT} max-w-[9rem] font-mono`}
              maxLength={7}
              value={color}
              onChange={(event) => setColor(event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`)}
            />
          </div>
          <p className="mt-1 text-xs text-ink-500">{tr("Matched closely, not to the exact pixel.")}</p>
        </div>
      )}

      <div className="rounded-xl bg-ink-50 px-3 py-2.5 text-xs leading-relaxed text-ink-700">
        <p>
          {tr(
            "The AI draws the whole design again with this one change, so look it over. Usually under a minute. It costs {credits}, which comes back if it fails. Your current version stays in the row of versions.",
            { credits: creditsLabel(FIX_COST) },
          )}
        </p>
        {watermarked && (
          <p className="mt-1.5 font-medium text-ink-900">
            {tr("This design has the watermark, so the new one will too until you buy credits.")}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="btn-secondary">
          {tr("Cancel")}
        </button>
        <button type="submit" disabled={problem !== null} title={problem ?? undefined} className="btn-primary">
          {tr("Fix it · {credits}", { credits: creditsLabel(FIX_COST) })}
        </button>
      </div>
    </form>
  );
}

/**
 * The window of one kind of fix (change a text, translate, recolor, remove): the few fields it needs and a plain line
 * about what it costs and does. It is open while `kind` is set. It only collects the fields; the page that opened it
 * decides what happens next (credits, the request, the progress line).
 */
export function FixDialog({
  kind,
  watermarked,
  onSubmit,
  onClose,
}: {
  kind: FixKind | null;
  watermarked: boolean;
  onSubmit: (kind: FixKind, fields: Record<string, string>) => void;
  onClose: () => void;
}) {
  const tr = useTr();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !kind) return;
    if (!element.open) element.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [kind]);

  if (!kind) return null;
  const info = FIXES[kind];

  return (
    <dialog
      ref={dialog}
      aria-labelledby="fix-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      // Inside My files the window sits in another one that steps through designs with the arrow keys.
      onKeyDown={(event) => event.stopPropagation()}
      className="m-auto max-h-[94vh] w-[min(100%-1rem,30rem)] overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-ink-950/60 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{tr("Fix something")}</p>
          <h2 id="fix-dialog-title" className="mt-1 text-xl font-bold tracking-tight text-ink-950">
            {tr(info.label)}
          </h2>
          <p className="mt-1 text-sm text-ink-600">{tr(info.hint)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("Close")}
          className="-mr-2 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-ink-500 hover:bg-ink-100 hover:text-ink-900"
        >
          ×
        </button>
      </div>
      <FixForm key={kind} kind={kind} watermarked={watermarked} onSubmit={(fields) => onSubmit(kind, fields)} onClose={onClose} />
    </dialog>
  );
}