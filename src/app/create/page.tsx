import { CreateView, createMetadata } from "@/components/views/create";

export const metadata = createMetadata("en");

export default function CreatePage() {
  return <CreateView locale="en" />;
}