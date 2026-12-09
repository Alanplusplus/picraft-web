"use client";

import Image from "next/image";
import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { delocalizePath, homePath, type Locale } from "@/lib/i18n";
import type { MakerMenuGroup } from "@/lib/nav";
import { SITE_NAME } from "@/lib/site";

import { AccountMenu } from "./account-menu";
import { Dropdown } from "./dropdown";
import { useLocale, useT } from "./locale-provider";

function Logo() {
  const locale = useLocale();
  return (
    <Link href={homePath(locale)} className="flex shrink-0 items-center gap-1.5">
      <Image src="/images/logo-64.png" alt="" width={28} height={28} className="h-7 w-7" priority />
      <Image
        src="/images/wordmark.png"
        alt={SITE_NAME}
        width={122}
        height={28}
        className="h-5 w-auto sm:h-6"
        priority
      />
    </Link>
  );
}

interface NavItem {
  href: string;
  label: string;
  /** Path prefix that marks the link as the current one, when it is not the `href` itself (an anchor, say). */
  match?: string;
}

/**
 * The bar, left to right: the Makers menu (every maker, by category), then these links, then the Resources menu. The
 * free tools are in the bar because they are a way in of their own, and My files because people come back for their
 * designs. Pricing has no place in the bar: the credit balance at the right is the way to buy (account-menu.tsx), and
 * the footer and the phone menu link to it as well. The links are written as English paths; `Link` adds the prefix of the language.
 */
function useNav() {
  const locale = useLocale();
  const t = useT();
  const files: NavItem = { href: "/history", label: t("nav.files") };
  const tools: NavItem = { href: "/tools", label: t("nav.freeTools") };
  return {
    locale,
    t,
    barLinks: [tools, files],
    toolsLink: tools,
    filesLink: files,
    pricingLink: { href: "/pricing", label: t("nav.pricing") } satisfies NavItem,
    /** Reading and reference pages. They share one menu so the bar stays short; the footer lists them too. */
    resourceLinks: [
      { href: "/sizes", label: t("nav.sizes") },
      { href: "/gallery", label: t("nav.gallery") },
      { href: "/blog", label: t("nav.blog") },
    ] as NavItem[],
    allMakers: { href: "/create", label: t("nav.allMakers") } satisfies NavItem,
  };
}

/** The path of the page without the prefix of its language, to compare with the English paths of the links. */
function useEnglishPathname(): string {
  return delocalizePath(usePathname() ?? "/").path;
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const BAR_ITEM = "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition";

function NavLink({ href, label, match }: NavItem) {
  const active = isActive(useEnglishPathname(), match ?? href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${BAR_ITEM} ${active ? "bg-ink-100 text-ink-950" : "text-ink-700 hover:bg-ink-100 hover:text-ink-950"}`}
    >
      {label}
    </Link>
  );
}

/** Every maker, grouped by category, with the category pages and the page of all makers. */
function MakersMenu({ groups }: { groups: MakerMenuGroup[] }) {
  const pathname = useEnglishPathname();
  const { t, allMakers } = useNav();
  const active = isActive(pathname, allMakers.href) || groups.some((group) => isActive(pathname, group.href));
  // A few categories fit three columns; one or two read better as a narrow list.
  const wide = groups.length > 2;
  return (
    <Dropdown
      button={t("nav.makers")}
      buttonClassName={(open) =>
        `${BAR_ITEM} flex items-center gap-1 ${
          active || open ? "bg-ink-100 text-ink-950" : "text-ink-700 hover:bg-ink-100 hover:text-ink-950"
        }`
      }
      width={wide ? "w-[44rem] max-w-[calc(100vw-2rem)]" : "w-72"}
    >
      {/* Columns, not a grid: the categories differ a lot in length (one maker to five), and a grid would give every
          row the height of its tallest category. Each category stays whole in one column and the browser balances them. */}
      <div className={`${wide ? "columns-3" : "columns-1"} gap-x-3 p-1`}>
        {groups.map((group) => (
          <div key={group.id} className="mb-3 break-inside-avoid">
            <Link
              href={group.href}
              aria-current={pathname === group.href ? "page" : undefined}
              className="block rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-950 transition hover:bg-ink-50 aria-[current=page]:bg-brand-50"
            >
              {group.name}
            </Link>
            <ul>
              {group.makers.map((maker) => (
                <li key={maker.href}>
                  <Link
                    href={maker.href}
                    aria-current={isActive(pathname, maker.href) ? "page" : undefined}
                    className="block rounded-lg px-2 py-1.5 text-sm text-ink-700 transition hover:bg-ink-50 hover:text-ink-950 aria-[current=page]:bg-brand-50 aria-[current=page]:text-ink-950"
                  >
                    {maker.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-1 border-t border-ink-100 p-1 pt-2">
        <Link
          href={allMakers.href}
          aria-current={pathname === allMakers.href ? "page" : undefined}
          className="block rounded-lg px-2 py-1.5 text-sm font-semibold text-brand-700 transition hover:bg-ink-50 aria-[current=page]:bg-brand-50"
        >
          {allMakers.label}
        </Link>
      </div>
    </Dropdown>
  );
}

function ResourcesMenu() {
  const pathname = useEnglishPathname();
  const { t, resourceLinks } = useNav();
  const active = resourceLinks.some((link) => isActive(pathname, link.match ?? link.href));
  return (
    <Dropdown
      button={t("nav.resources")}
      buttonClassName={(open) =>
        `${BAR_ITEM} flex items-center gap-1 ${
          active || open ? "bg-ink-100 text-ink-950" : "text-ink-700 hover:bg-ink-100 hover:text-ink-950"
        }`
      }
      width="w-44"
    >
      <ul>
        {resourceLinks.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={isActive(pathname, link.match ?? link.href) ? "page" : undefined}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-ink-950 transition hover:bg-ink-50 aria-[current=page]:bg-brand-50"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </Dropdown>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className="text-ink-700"
    >
      {open ? (
        <>
          <line x1="4" y1="4" x2="16" y2="16" />
          <line x1="16" y1="4" x2="4" y2="16" />
        </>
      ) : (
        <>
          <line x1="3" y1="5" x2="17" y2="5" />
          <line x1="3" y1="10" x2="17" y2="10" />
          <line x1="3" y1="15" x2="17" y2="15" />
        </>
      )}
    </svg>
  );
}

function MobileGroup({ title, links, onNavigate }: { title: string; links: NavItem[]; onNavigate: () => void }) {
  return (
    <div>
      <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">{title}</p>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          onClick={onNavigate}
          className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink-800 hover:bg-ink-100"
        >
          {link.label}
        </Link>
      ))}
    </div>
  );
}

export function SiteHeader({ makerMenu }: { makerMenu: Record<Locale, MakerMenuGroup[]> }) {
  // The menu is open only for the page it was opened on, so navigating closes it without an effect.
  const pathname = usePathname();
  const { locale, t, barLinks, toolsLink, filesLink, pricingLink, resourceLinks, allMakers } = useNav();
  const groups = makerMenu[locale];
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const menuOpen = openedOn === pathname;
  const setMenuOpen = (open: boolean) => setOpenedOn(open ? pathname : null);
  const close = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-30 border-b border-ink-200/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />

        <nav aria-label={t("nav.main")} className="ml-4 hidden flex-1 items-center gap-0.5 lg:flex">
          <MakersMenu groups={groups} />
          {barLinks.map((link) => (
            <NavLink key={link.href} {...link} />
          ))}
          <ResourcesMenu />
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <AccountMenu />
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-white hover:bg-ink-50 lg:hidden"
            aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
          >
            <MenuIcon open={menuOpen} />
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-menu" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-ink-200 bg-paper lg:hidden">
          <nav aria-label={t("nav.main")} className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
            <MobileGroup
              title={t("nav.makers")}
              links={[
                allMakers,
                ...groups.map((group) => ({ href: group.href, label: group.name })),
              ]}
              onNavigate={close}
            />
            <MobileGroup title={t("nav.tools")} links={[toolsLink]} onNavigate={close} />
            <MobileGroup title={t("nav.account")} links={[filesLink, pricingLink]} onNavigate={close} />
            <MobileGroup title={t("nav.resources")} links={resourceLinks} onNavigate={close} />
          </nav>
        </div>
      )}
    </header>
  );
}
