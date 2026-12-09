import { AiPhotoshootView, aiPhotoshootMetadata } from "@/components/views/ai-photoshoot";

export const metadata = aiPhotoshootMetadata("en");

export default function AiPhotoshootPage() {
  return <AiPhotoshootView locale="en" />;
}