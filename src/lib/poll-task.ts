import { api } from "./api-client";
import type { TaskView } from "./types";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 6 * 60 * 1000;

/** Waits for an edit to finish: the finished task, or the reason it did not. */
export async function pollTask(taskId: string, stopped: () => boolean): Promise<{ task: TaskView } | { error: string }> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (!stopped() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const res = await api.task(taskId);
    if (res.code !== 200 || !res.data) continue;
    if (res.data.status === "done") return { task: res.data };
    if (res.data.status === "failed") return { error: res.data.error ?? "That didn't work. Please try again." };
  }
  return { error: "This is taking longer than usual. The result will appear in My files when it's ready." };
}
