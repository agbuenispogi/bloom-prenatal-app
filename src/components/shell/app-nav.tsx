"use client";

import { SunHorizonIcon, CalendarBlankIcon, DropIcon, GearSixIcon } from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const ITEMS: { href: string; label: string; icon: Icon; match: (p: string) => boolean }[] = [
  { href: "/", label: "Today", icon: SunHorizonIcon, match: (p) => p === "/" },
  { href: "/history", label: "History", icon: CalendarBlankIcon, match: (p) => p.startsWith("/history") },
  { href: "/sugar", label: "Sugar", icon: DropIcon, match: (p) => p.startsWith("/sugar") },
  { href: "/settings", label: "Settings", icon: GearSixIcon, match: (p) => p.startsWith("/settings") },
];

// Width of each section's page column, so desktop links end on the content's right edge.
function columnWidth(path: string): number {
  if (path.startsWith("/history") || path.startsWith("/sugar")) return 720;
  if (path.startsWith("/settings")) return 640;
  if (path.startsWith("/onboarding")) return 448;
  return 1120;
}

// Phones: a bottom bar in the thumb zone. Wider screens: quiet links at the top right of the page column.
export function AppNav({ hrefPrefix = "", sugar = false }: { hrefPrefix?: string; sugar?: boolean }) {
  const path = usePathname();
  const local = hrefPrefix ? path.replace(hrefPrefix, "").replace(/^\/home/, "") || "/" : path;
  // The tab she tapped lights up at once; it only counts while we're still on the page she tapped from.
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  const pendingHref = tapped && tapped.from === local ? tapped.href : null;
  return (
    <nav
      aria-label="Main"
      style={{ ["--col" as string]: `${columnWidth(local)}px` }}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:absolute md:border-t-0 md:inset-x-auto md:top-[max(1.25rem,env(safe-area-inset-top))] md:right-[max(0.75rem,calc((100vw-var(--col))/2+0.75rem))] md:bottom-auto md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-md md:gap-1">
        {ITEMS.filter((i) => sugar || i.href !== "/sugar").map(({ href, label, icon: NavIcon, match }) => {
          const active = pendingHref ? pendingHref === href : match(local);
          return (
            <li key={href} className="flex-1">
              <Link
                href={hrefPrefix ? `${hrefPrefix}${href === "/" ? "/home" : href}` : href}
                aria-current={match(local) ? "page" : undefined}
                onClick={() => setTapped({ href, from: local })}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.75rem] font-medium md:min-h-11 md:flex-row md:gap-2 md:rounded-[12px] md:px-4 md:text-[0.9375rem] ${active ? "text-ink md:bg-card" : "text-ink-soft"}`}
              >
                <span className={`flex h-7 items-center justify-center ${active ? "text-ribbon" : ""}`}>
                  <NavIcon aria-hidden className="size-6 md:size-5" weight={active ? "fill" : "regular"} />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
