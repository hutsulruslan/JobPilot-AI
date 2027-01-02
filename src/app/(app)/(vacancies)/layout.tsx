import { button } from "@/components/button";
import { readCriteria, readLatestSearch } from "@/lib/search/read";
import { readLatestRun, readVacancies } from "@/lib/vacancies/read";
import { LatestRun } from "./latest-run";
import { LatestSearch } from "./latest-search";
import { VacancyList } from "./vacancy-list";

/** Holds the list for both addresses, so it keeps its place when another vacancy opens. */
export default async function VacanciesLayout({ children }: LayoutProps<"/">) {
  const [vacancies, run, search, criteria] = await Promise.all([
    readVacancies(),
    readLatestRun(),
    readLatestSearch(),
    readCriteria(),
  ]);

  return (
    <div className="wide:grid wide:grid-cols-[19.5rem_minmax(0,1fr)]">
      <a href="#vacancy" className={`${button.primary} skip-link max-wide:hidden`}>
        Skip the list
      </a>
      {/* On a narrow screen the page of a vacancy replaces the list. */}
      <div
        data-list
        className="flex flex-col gap-5 px-1.5 pt-4.5 pb-7 icons:px-3 max-wide:has-[+div_[data-vacancy-page]]:hidden wide:sticky wide:top-0 wide:h-dvh wide:self-start wide:overflow-y-auto wide:[scrollbar-gutter:stable]"
      >
        <LatestSearch search={search} hasCriteria={criteria !== null} />
        <LatestRun run={run} />
        <VacancyList vacancies={vacancies} />
      </div>
      <div id="vacancy" className="min-w-0 wide:min-h-dvh wide:border-l wide:border-line">
        {children}
      </div>
    </div>
  );
}
