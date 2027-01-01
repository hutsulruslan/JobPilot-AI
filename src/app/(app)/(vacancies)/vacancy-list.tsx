import { Badge } from "@/components/badge";
import { LocalDay } from "@/components/local-time";
import { countBriefly, groupVacancies, vacancyState } from "@/lib/vacancies/present";
import type { ListedVacancy } from "@/lib/vacancies/read";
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
          <div className="flex items-center justify-between px-2.5 pt-2.5 pb-1 text-small">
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
                  <span className="text-small text-muted">
                    {vacancy.company && (
                      <>
                        <bdi className="outside-text">{vacancy.company}</bdi>,{" "}
                      </>
                    )}
                    added <LocalDay value={vacancy.created_at} />
                  </span>
                  <span className="text-small text-muted">
                    {vacancy.analyses ? (
                      countBriefly(vacancy.analyses)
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
