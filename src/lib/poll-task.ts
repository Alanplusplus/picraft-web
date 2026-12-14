import { api } from "./api-client";
import type { TaskView } from "./types";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 6 * 60 * 1000;

interface PollOptions {
  /** How often to ask. The text reader, which answers in a few seconds, asks more often than the picture tools. */
  intervalMs?: number;
  /** How long to wait before giving up on the page (the task goes on in the backend). */
  timeoutMs?: number;
  /** What to say after that. The default points to My files, which only holds what makes a file. */
  timeoutError?: string;
}

/** Waits for an edit to finish: the finished task, or the reason it did not. */
export async function pollTask(
  taskId: string,
  stopped: () => boolean,
  options: PollOptions = {},
): Promise<{ task: TaskView } | { error: string }> {
  const interval = options.intervalMs ?? POLL_INTERVAL_MS;
  const deadline = Date.now() + (options.timeoutMs ?? POLL_TIMEOUT_MS);
  while (!stopped() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, interval));
    const res = await api.task(taskId);
    if (res.code !== 200 || !res.data) continue;
    if (res.data.status === "done") return { task: res.data };
    if (res.data.status === "failed") return { error: res.data.error ?? "That didn't work. Please try again." };
  }
  return {
    error: options.timeoutError ?? "This is taking longer than usual. The result will appear in My files when it's ready.",
  };
}
