"use client";

import { fill, type Tr } from "./i18n";
import { type ExportFormat, createCanvas, encode, fitWithinLimits } from "./image-edit";
import { inspectPicture } from "./image-file";

/**
 * A picture the visitor chose for an in-browser tool, as a canvas: turned upright (phone photos carry a rotation tag),
 * and shrunk to the working limits when it is larger. Nothing is uploaded. Throws a message fit to show the visitor.
 */
export async function canvasFromFile(file: File, tr: Tr = (text, vars) => fill(text, vars)): Promise<HTMLCanvasElement> {
  await inspectPicture(file); // type and size checks, with their messages
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(tr("This image could not be read. Please use a JPG, PNG or WebP image."));
  }
  const size = fitWithinLimits(bitmap.width, bitmap.height);
  const canvas = createCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error(tr("Your browser couldn't process this image."));
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Saves a file from memory under `name`, the way a download link would. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** `photo.JPG` -> `photo`, for naming what comes out. */
export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, "") || "picture";
}

/**
 * The picture as a file in `format`, and the format it really is: a browser that cannot save WebP hands back a PNG, and
 * the caller names and describes the file by the format it got.
 */
export async function encodeAs(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
  tr: Tr = (text, vars) => fill(text, vars),
): Promise<{ blob: Blob; format: ExportFormat }> {
  const blob = await encode(canvas, format, quality, tr);
  const actual: ExportFormat = blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : format;
  return { blob, format: actual };
}
