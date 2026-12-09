import { GalleryView, galleryMetadata } from "@/components/views/gallery";

export const metadata = galleryMetadata("en");

export default function GalleryPage() {
  return <GalleryView locale="en" />;
}