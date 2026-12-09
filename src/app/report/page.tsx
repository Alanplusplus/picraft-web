import { ReportView, reportMetadata } from "@/components/views/report";
import { cleanTaskId } from "@/lib/report";

export const metadata = reportMetadata("en");

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const raw = (await searchParams).task;
  const taskId = cleanTaskId(Array.isArray(raw) ? raw[0] : raw);

  return <ReportView locale="en" taskId={taskId} />;
}