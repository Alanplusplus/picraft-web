import { HistoryView, historyMetadata } from "@/components/views/history";

export const metadata = historyMetadata("en");

export default function HistoryPage() {
  return <HistoryView locale="en" />;
}