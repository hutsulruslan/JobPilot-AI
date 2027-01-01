import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { button } from "./button";
import { Logo } from "./logo";

const sections = [
  { name: "Vacancies", href: "/" },
  { name: "Profile", href: "/profile" },
] as const;

/** The header of every page for signed-in users. */
export function Header({ section, email }: { section: (typeof sections)[number]["name"]; email: string | undefined }) {
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas px-4 py-2 wide:sticky wide:top-0 wide:z-10 wide:h-16 wide:flex-nowrap">
      <Logo />
      <nav aria-label="Main" className="flex gap-1">
        {sections.map(({ name, href }) => (
          <Link
            key={name}
            href={href}
            // Every page is rendered on request, so loading links in advance would only add requests.
            prefetch={false}
            aria-current={name === section ? "true" : undefined}
            className="inline-flex min-h-11 items-center rounded-control px-3 no-underline hover:bg-surface aria-[current]:bg-raised"
          >
            {name}
          </Link>
        ))}
      </nav>
      <p className="ml-auto min-w-0 text-small text-muted">Signed in as {email}</p>
      <form action={signOut}>
        <button className={button.secondary}>Sign out</button>
      </form>
    </header>
  );
}
