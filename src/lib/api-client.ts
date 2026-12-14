import { readGaIds } from "./analytics";
import type { EditOp, FixKind } from "./edits";
import type { Account, ClientPackCatalog, ConfirmResult, Envelope, TaskView } from "./types";

async function request<T>(url: string, body?: unknown): Promise<Envelope<T>> {
  try {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    return (await res.json()) as Envelope<T>;
  } catch {
    return { code: 0, message: "Network error. Check your connection and try again.", data: null };
  }
}

/** What the old upload route (a base64 body through the web host) can carry: the host's request limit is about 4.5 MB. */
const BASE64_UPLOAD_MAX_BYTES = 3_000_000;

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

interface SignedUpload {
  url: string;
  fields: Record<string, string>;
  /** The link to give back with a generation or an edit. */
  image: string;
}

/**
 * Sends a picture to the storage bucket without passing it through the web host: the site only signs a form, and the
 * browser posts the file to the bucket itself. That is how a picture of up to 12 MB gets through. If the direct post
 * does not work (for example the bucket has no CORS rule for this address yet) a picture of up to 3 MB goes the old
 * way, as base64 through the site.
 */
async function uploadFile(file: Blob): Promise<Envelope<{ url: string }>> {
  const signed = await request<SignedUpload>("/api/upload/sign", { content_type: file.type, size: file.size });
  if (signed.code === 200 && signed.data) {
    try {
      const form = new FormData();
      for (const [name, value] of Object.entries(signed.data.fields)) form.append(name, value);
      form.append("file", file); // the file goes last
      const res = await fetch(signed.data.url, { method: "POST", body: form });
      if (res.ok) return { code: 200, message: "", data: { url: signed.data.image } };
    } catch {
      // Falls through to the old route.
    }
  } else if (signed.code !== 0 && signed.code !== 404 && signed.code !== 503) {
    return { code: signed.code, message: signed.message, data: null }; // a refusal that would not change on a retry
  }
  if (file.size > BASE64_UPLOAD_MAX_BYTES) {
    return { code: 0, message: "The upload didn't go through. Please check your connection and try again.", data: null };
  }
  return api.upload(await readAsDataUrl(file));
}

export const api = {
  session: (fingerprint: string) => request<{ account: Account }>("/api/session", { fingerprint }),
  upload: (imageBase64: string) => request<{ url: string }>("/api/upload", { image_base64: imageBase64 }),
  /** Uploads a picture straight to storage (up to 12 MB); the answer is the same as `upload`'s. */
  uploadFile,
  generate: (scene: string, fields: Record<string, string>, images: Record<string, string>) =>
    request<{ task_id: string; account: Account }>("/api/generate", { scene, fields, images, ga: readGaIds() }),
  task: (taskId: string) => request<TaskView>(`/api/task/${encodeURIComponent(taskId)}`),
  /** An edit of a finished design that costs credits (see lib/edits.ts); the answer is a new task to poll. */
  processTask: (taskId: string, op: EditOp, file?: string) =>
    request<{ task_id: string; account: Account }>(`/api/task/${encodeURIComponent(taskId)}/process`, {
      op,
      file,
      ga: readGaIds(),
    }),
  /** A fix of a finished design that costs a credit (see FIXES in lib/edits.ts); the answer is a new task to poll. */
  fixTask: (taskId: string, kind: FixKind, fields: Record<string, string>) =>
    request<{ task_id: string; account: Account }>(`/api/task/${encodeURIComponent(taskId)}/fix`, {
      kind,
      fields,
      ga: readGaIds(),
    }),
  /**
   * An edit of a picture the visitor uploaded (the free tools under /tools); `image` is the link `upload` returned.
   * `options` are the choices an edit has (the text reader: its style and the language of the summary).
   */
  editUpload: (op: EditOp, image: string, options?: Record<string, string>) =>
    request<{ task_id: string; account: Account }>("/api/edit", { op, image, options, ga: readGaIds() }),
  history: () => request<{ items: TaskView[] }>("/api/history"),
  packs: () => request<ClientPackCatalog>("/api/checkout"),
  checkout: (item: { pack: string } | { plan: string }, returnPath: string, ga: { clientId?: string; sessionId?: string }) =>
    request<{ url: string }>("/api/checkout", { ...item, returnPath, ga }),
  /** An address of Waffo's customer portal, where the subscription is cancelled or the card changed. */
  subscriptionPortal: () => request<{ url: string }>("/api/subscription/portal", {}),
  confirmPayment: () => request<ConfirmResult>("/api/checkout/confirm", {}),
  sendRestoreLink: (email: string) => request<null>("/api/account/send-link", { email }),
};
