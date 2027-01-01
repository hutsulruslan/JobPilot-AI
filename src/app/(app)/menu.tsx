"use client";

import { Briefcase, Plug, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";

const groups = [
  {
    name: "Workspace",
    entries: [
      { name: "Vacancies", href: "/", within: "/vacancies/", Icon: Briefcase },
      { name: "Profile", href: "/profile", within: "/profile/", Icon: UserRound },
    ],
  },
  {
    name: "System",
    entries: [
      { name: "Connections", href: "/connections", within: "/connections/", Icon: Plug },
      { name: "Settings", href: "/settings", within: "/settings/", Icon: Settings },
    ],
  },
];

/** One list in three forms: names at the side, icons at the side, and a bar at the bottom of a phone. */
export function Menu() {
  const path = usePathname();

  return (
    <nav
      aria-label="Main"
      className="z-20 bg-sidebar max-icons:fixed max-icons:inset-x-0 max-icons:bottom-0 max-icons:grid max-icons:h-16 max-icons:grid-cols-4 max-icons:border-t max-icons:border-line icons:sticky icons:top-0 icons:flex icons:h-dvh icons:flex-col icons:gap-5 icons:self-start icons:px-3 icons:py-5"
    >
      <div className="flex max-icons:hidden icons:max-names:justify-center names:px-2.5">
        <Logo nameClassName="max-names:sr-only" />
      </div>
      {groups.map((group) => (
        <div key={group.name} className="max-icons:contents">
          <p id={`menu-${group.name}`} className="px-2.5 pb-1.5 text-small text-muted max-names:hidden">
            {group.name}
          </p>
          <ul aria-labelledby={`menu-${group.name}`} className="max-icons:contents">
            {group.entries.map(({ name, href, within, Icon }) => (
              <li key={name}>
                <Link
                  href={href}
                  // Every page is rendered on request, so loading links in advance would only add requests.
                  prefetch={false}
                  aria-current={path === href ? "page" : path.startsWith(within) ? "true" : undefined}
                  className="group relative flex items-center rounded-control text-muted no-underline transition-colors hover:text-ink aria-[current]:text-ink max-icons:h-full max-icons:flex-col max-icons:justify-center max-icons:gap-0.5 max-icons:text-small max-icons:-outline-offset-2 icons:min-h-11 icons:not-aria-[current]:hover:bg-surface icons:aria-[current]:bg-raised icons:max-names:justify-center names:gap-2.5 names:px-2.5"
                >
                  <Icon size={18} strokeWidth={1.6} className="shrink-0" />
                  {/* Beside an icon alone, the name appears as a hint for the mouse and the keyboard. */}
                  <span className="icons:max-names:pointer-events-none icons:max-names:absolute icons:max-names:left-full icons:max-names:rounded-control icons:max-names:border icons:max-names:border-line icons:max-names:bg-surface icons:max-names:px-3 icons:max-names:py-1.5 icons:max-names:whitespace-nowrap icons:max-names:text-ink icons:max-names:opacity-0 icons:max-names:shadow-float icons:max-names:transition-opacity icons:max-names:group-hover:pointer-events-auto icons:max-names:group-hover:opacity-100 icons:max-names:group-focus-visible:opacity-100">
                    {name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
