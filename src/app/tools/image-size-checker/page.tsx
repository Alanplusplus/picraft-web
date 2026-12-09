import { ImageSizeCheckerView, imageSizeCheckerMetadata } from "@/components/views/image-size-checker";
import { validateInternalLinks } from "@/lib/links";
import { logToolIndexability } from "@/lib/tools";

export const metadata = imageSizeCheckerMetadata("en");

export default function ImageSizeCheckerPage() {
  logToolIndexability();
  validateInternalLinks();
  return <ImageSizeCheckerView locale="en" />;
}