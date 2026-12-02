"use client";

/** Downscales a user photo in the browser and re-encodes it as JPEG so uploads stay small. */
export async function prepareUpload(file: File, maxSide = 2048): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format isn't supported by your browser. Please use a JPG, PNG or WebP photo.");
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process this image.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return canvas.toDataURL("image/jpeg", 0.9);
}

/** The most a picture may weigh: the same limit as the backend (backend/app/services/uploads.py). */
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** A picture the visitor chose for a free tool: how big it is, as it is shown (a photo taken sideways is turned upright). */
export async function inspectPicture(file: File): Promise<{ width: number; height: number }> {
  const known = PICTURE_TYPES.includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!known) throw new Error("Please choose a JPG, PNG or WebP image.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be 12 MB or smaller.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    throw new Error("This image could not be read. Please use a JPG, PNG or WebP image.");
  }
}

/** The file as it is, with its content type filled in from the name when the browser left it empty. */
export function typedPicture(file: File): Blob {
  if (PICTURE_TYPES.includes(file.type)) return file;
  const name = file.name.toLowerCase();
  const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return new Blob([file], { type });
}

/** The bytes behind a `data:` address, for sending them as a file. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}
