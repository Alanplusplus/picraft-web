import Link from "@/components/link";

import { makeT, type Locale } from "@/lib/i18n";
import type { Crumb } from "@/lib/schema";

/** Visible breadcrumb trail. The last crumb is the current page and is not a link. */
export function Breadcrumb({ crumbs, locale = "en" }: { crumbs: Crumb[]; locale?: Locale }) {
  return (
    <nav aria-label={makeT(locale)("page.breadcrumb")} className="text-sm text-ink-500">
      {crumbs.map((crumb, index) => (
        <span key={crumb.path}>
          {index > 0 && <span className="mx-2">/</span>}
          {index === crumbs.length - 1 ? (
            <span className="text-ink-900">{crumb.name}</span>
          ) : (
            <Link href={crumb.path} className="hover:text-ink-900">
              {crumb.name}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
