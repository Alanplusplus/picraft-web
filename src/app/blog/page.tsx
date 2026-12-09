import { BlogIndexView, blogIndexMetadata } from "@/components/views/blog-index";

export const metadata = blogIndexMetadata("en");

export default function BlogPage() {
  return <BlogIndexView locale="en" />;
}