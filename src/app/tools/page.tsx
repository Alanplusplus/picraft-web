import { ToolsIndexView, toolsIndexMetadata } from "@/components/views/tools-index";

export const metadata = toolsIndexMetadata("en");

export default function ToolsPage() {
  return <ToolsIndexView locale="en" />;
}