import { HomeView, homeMetadata } from "@/components/views/home";

export const metadata = homeMetadata("en");

export default function HomePage() {
  return <HomeView locale="en" />;
}