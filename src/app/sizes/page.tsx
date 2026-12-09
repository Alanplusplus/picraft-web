import { SizesIndexView, sizesIndexMetadata } from "@/components/views/sizes-index";

export const metadata = sizesIndexMetadata("en");

export default function SizesPage() {
  return <SizesIndexView locale="en" />;
}