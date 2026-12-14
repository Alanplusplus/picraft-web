"use client";

import { useState, type ReactNode } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { baseName, canvasFromFile } from "@/lib/browser-picture";
import { msg, type Tr } from "@/lib/i18n";
import type { FileSample } from "@/lib/types";

import { PhotoDrop } from "./photo-drop";
import { TileStrip } from "./sample-stage";
import { UploadNotice } from "./upload-notice";
import { Workbench } from "./workbench";

/**
 * The frame of every in-browser tool that works on pictures the visitor chooses (crop, resize, convert, colors,
 * pixelate, filters): the drop box next to examples to try, then the picture and the tool's own controls, an error
 * line and the reminder that nothing is uploaded. The tool supplies only what is in the middle, so every one of them
 * behaves the same way before and after a picture is chosen.
 */

export interface LoadedPicture {
  name: string;
  canvas: HTMLCanvasElement;
  /** One of the example pictures, not the visitor's own. */
  sample?: boolean;
  /** Size of the file as chosen, in bytes. */
  bytes?: number;
  /** What the file was, such as "image/webp", when the browser said. */
  type?: string;
  /** The file itself, for a tool that has to read it again (an SVG drawn at another size). */
  file?: File;
}

export type PictureLoader = (file: File, tr: Tr) => Promise<HTMLCanvasElement>;

export interface ShellApi {
  pictures: LoadedPicture[];
  /** The settings of the example the visitor started from, if they did; a tool reads them once, when it starts. */
  initial: FileSample["options"];
  /** Adds pictures (or replaces the one picture, in a tool that takes one). */
  add: (files: File[]) => Promise<void>;
  /** Leaves out one picture of several; the last one leaving is the same as starting over. */
  remove: (index: number) => void;
  /** Back to the empty state. */
  reset: () => void;
  /** Shows a message under the tool, or clears it. */
  report: (message: string | null) => void;
  reading: boolean;
}

const MAX_PICTURES = 20;

const RUNS_HERE = msg("Runs in your browser: nothing is uploaded, and there is no limit and no sign-up.");
const EXAMPLE_LOADED = msg("Example loaded.");
const ADD_OWN = msg("Add your own picture to replace it.");
const START_OVER = msg("Start over");
const ANOTHER = msg("Choose another picture");
const MORE = msg("Add more pictures");

function mimeOfName(name: string): string {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  return (
    { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", gif: "image/gif" }[
      ext
    ] ?? ""
  );
}

export function PictureShell({
  slug,
  prompt,
  samples = [],
  multiple = false,
  accept,
  hint,
  load = canvasFromFile,
  children,
}: {
  slug: string;
  prompt: string;
  samples?: FileSample[];
  multiple?: boolean;
  accept?: string;
  hint?: string;
  /** Reads a file into a canvas; the default takes JPG, PNG and WebP. */
  load?: PictureLoader;
  children: (api: ShellApi) => ReactNode;
}) {
  const tr = useTr();
  const [pictures, setPictures] = useState<LoadedPicture[]>([]);
  const [initial, setInitial] = useState<FileSample["options"]>(undefined);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Counts the pictures chosen, so that a tool starts afresh when one picture replaces another. */
  const [version, setVersion] = useState(0);

  async function add(files: File[]) {
    if (reading || files.length === 0) return;
    setReading(true);
    setError(null);
    const loaded: LoadedPicture[] = [];
    let problem: string | null = null;
    const room = multiple ? Math.max(0, MAX_PICTURES - pictures.length) : 1;
    if (files.length > room) problem = tr("Up to {max} pictures at once.", { max: MAX_PICTURES });
    for (const file of files.slice(0, room)) {
      try {
        loaded.push({ name: file.name, canvas: await load(file, tr), bytes: file.size, type: file.type || mimeOfName(file.name), file });
      } catch (e) {
        problem = e instanceof Error ? e.message : tr("This image could not be read.");
      }
    }
    if (loaded.length > 0) {
      setPictures((current) => (multiple ? [...current, ...loaded] : loaded));
      if (!multiple) setVersion((current) => current + 1);
      trackEvent("tool_pick", { tool: slug, count: loaded.length });
    }
    setError(problem);
    setReading(false);
  }

  async function playExample(sample: FileSample) {
    if (reading) return;
    setReading(true);
    setError(null);
    trackEvent("example_play", { tool: slug, sample: sample.id });
    try {
      const response = await fetch(`/tool-samples/${sample.file}`);
      if (!response.ok) throw new Error(tr("The example could not be loaded. Try again, or add your own pictures."));
      const blob = await response.blob();
      const type = blob.type || mimeOfName(sample.file);
      const file = new File([blob], sample.file, { type });
      setPictures([{ name: sample.file, canvas: await load(file, tr), sample: true, bytes: file.size, type, file }]);
      setInitial(sample.options);
      setVersion((current) => current + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("The example could not be loaded."));
    } finally {
      setReading(false);
    }
  }

  function remove(index: number) {
    if (pictures.length <= 1) {
      reset();
      return;
    }
    setPictures((current) => current.filter((_, position) => position !== index));
  }

  function reset() {
    setPictures([]);
    setInitial(undefined);
    setError(null);
  }

  const footer = (
    <>
      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}
      <UploadNotice />
      <p className="mt-3 text-xs text-ink-500">{tr(RUNS_HERE)}</p>
    </>
  );

  if (pictures.length === 0) {
    return (
      <section aria-label={tr("Tool")} className="mt-6">
        <Workbench
          phase="idle"
          run={0}
          showStage={samples.length > 0}
          input={
            <div className="panel p-4 sm:p-5">
              <PhotoDrop prompt={prompt} hint={hint} accept={accept} multiple={multiple} busy={reading} onFiles={(files) => void add(files)} />
              {footer}
            </div>
          }
          output={
            <TileStrip
              ratio={1}
              note={tr("No upload needed")}
              onPick={(id) => {
                const sample = samples.find((item) => item.id === id);
                if (sample) void playExample(sample);
              }}
              tiles={samples.map((sample) => ({
                id: sample.id,
                label: sample.label,
                content: (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/tool-samples/${sample.file}`}
                    alt={sample.alt}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                  />
                ),
              }))}
            />
          }
        />
      </section>
    );
  }

  const first = pictures[0];
  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">
        <span className="min-w-0 truncate">
          {first.sample ? (
            <>
              <span className="font-semibold text-ink-950">{tr(EXAMPLE_LOADED)}</span> {tr(ADD_OWN)}
            </>
          ) : pictures.length > 1 ? (
            tr("{count} pictures", { count: pictures.length })
          ) : (
            <span className="font-medium text-ink-950">{first.name}</span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer font-medium text-brand-700 underline underline-offset-2 focus-within:ring-2 focus-within:ring-ink-900 hover:text-brand-800">
            {tr(multiple ? MORE : ANOTHER)}
            <input
              type="file"
              accept={accept ?? "image/jpeg,image/png,image/webp"}
              multiple={multiple}
              className="sr-only"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (!multiple) setInitial(undefined);
                void add(files);
              }}
            />
          </label>
          <button type="button" onClick={reset} className="font-medium underline underline-offset-2 hover:text-ink-950">
            {tr(START_OVER)}
          </button>
        </span>
      </div>
      <div key={version} className="contents">
        {children({ pictures, initial, add, remove, reset, report: setError, reading })}
      </div>
      {footer}
    </section>
  );
}

/** The name a saved file gets: the picture's name, a short tag for what was done, and the extension. */
export function outputName(picture: Pick<LoadedPicture, "name">, tag: string, extension: string): string {
  return `${baseName(picture.name)}${tag ? `-${tag}` : ""}.${extension}`;
}
