import { countResults, groupVacancies, vacancyState } from "@/lib/vacancies/present";
import type { ListedVacancy } from "@/lib/vacancies/read";
import { Badge } from "./badge";
import { VacancyLink } from "./vacancy-link";

export function VacancyList({ vacancies }: { vacancies: ListedVacancy[] }) {
  const groups = groupVacancies(vacancies);
  const firstId = groups[0]?.vacancies[0]?.id;

  return (
    <nav aria-labelledby="vacancies" className="flex flex-col gap-3">
      <h2 id="vacancies" className="px-2.5 text-heading font-medium">
        Vacancies
      </h2>
      {groups.length === 0 && (
        <p className="px-2.5">No vacancies yet. They appear here as soon as they are added to your account.</p>
      )}
      {groups.map(({ result, vacancies }) => (
        <section key={result} aria-labelledby={`group-${result ?? "open"}`}>
          <div className="flex justify-between px-2.5 py-1">
            <h3 id={`group-${result ?? "open"}`} className="font-medium">
              {result ? <Badge state={result} /> : "Not analyzed"}
            </h3>
            <span className="text-muted">
              {vacancies.length}
              <span className="sr-only"> in this group</span>
            </span>
          </div>
          <ul>
            {vacancies.map((vacancy) => (
              <li key={vacancy.id}>
                <VacancyLink id={vacancy.id} isFirst={vacancy.id === firstId}>
                  <span dir="auto" className="outside-text font-medium">
                    {vacancy.title}
                  </span>
                  {vacancy.company && (
                    <span dir="auto" className="outside-text text-small text-muted">
                      {vacancy.company}
                    </span>
                  )}
                  <span className="text-small text-muted">
                    {vacancy.analyses ? (
                      countResults(vacancy.analyses.matches.length, vacancy.analyses.gaps.length)
                    ) : (
                      <Badge state={vacancyState(vacancy)} />
                    )}
                  </span>
                </VacancyLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
