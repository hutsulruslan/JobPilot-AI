import { redirect } from "next/navigation";
import { button } from "@/components/button";
import { Logo } from "@/components/logo";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { readLatestRun, readVacancies } from "@/lib/vacancies/read";
import { Connections } from "./connections";
import { LatestRun } from "./latest-run";
import { VacancyList } from "./vacancy-list";

/** Holds the list for both addresses, so it keeps its place when another vacancy opens. */
export default async function VacanciesLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const [vacancies, run] = await Promise.all([readVacancies(), readLatestRun()]);

  return (
    <>
      <a
        href="#vacancy"
        className={`${button.primary} sr-only focus:not-sr-only focus:absolute focus:top-2.5 focus:left-4 focus:z-20 focus:px-4 max-wide:hidden`}
      >
        Skip the list
      </a>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas px-4 py-2 wide:sticky wide:top-0 wide:z-10 wide:h-16 wide:flex-nowrap">
        <Logo />
        <p className="ml-auto min-w-0 text-small text-muted">Signed in as {data.claims.email}</p>
        <form action={signOut}>
          <button className={button.secondary}>Sign out</button>
        </form>
      </header>
      <main className="wide:grid wide:grid-cols-[21rem_minmax(0,1fr)]">
        {/* On a narrow screen the page of a vacancy replaces the list. */}
        <div className="scrollbar-thin flex flex-col gap-6 px-4 py-5 max-wide:has-[+div_[data-vacancy-page]]:hidden wide:sticky wide:top-16 wide:h-[calc(100dvh-4rem)] wide:overflow-y-auto wide:border-r wide:border-line">
          <LatestRun run={run} />
          <VacancyList vacancies={vacancies} />
          <Connections supabase={supabase} />
        </div>
        <div id="vacancy" className="min-w-0 wide:scroll-mt-16">
          {children}
        </div>
      </main>
    </>
  );
}
