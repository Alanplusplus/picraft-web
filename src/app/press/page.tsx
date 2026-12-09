import { PressView, pressMetadata } from "@/components/views/press";

export const metadata = pressMetadata("en");

export default function PressPage() {
  return <PressView locale="en" />;
}