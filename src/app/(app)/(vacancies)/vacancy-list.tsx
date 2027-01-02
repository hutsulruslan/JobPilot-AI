import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { Badge, stateWord } from "@/components/badge";
import { button } from "@/components/button";
import { LocalDay } from "@/components/local-time";
import { Note } from "@/components/note";
import { companyName, countBriefly, groupVacancies, queueState, vacancyState } from "@/lib/vacancies/present";
import type { ListedVacancy } from "@/lib/vacancies/read";
import { Fold } from "./fold";
import { VacancyLink } from "./vacancy-link";

const decided = { later: "Later", applied: "Applied", declined: "Not for me" };
type Group = ReturnType<typeof groupVacancies>[number];
const isDecided = (group: Group): group is Group & { name: keyof typeof decided } => group.name in decided;

export function VacancyList({ vacancies }: { vacancies: ListedVacancy[] }) {
  const groups = groupVacancies(vacancies);
  const firstId = groups[0]?.vacancies[0]?.id;
  const mine = groups.filter(isDecided);

  return (
    <nav aria-labelledby="vacancies" className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-2 pl-2.5">
        <h2 id="vacancies" className="text-heading font-medium">
          Vacancies
        </h2>
        {groups.length > 0 && (
          <Link href="/vacancies/new" prefetch={false} aria-label="Add a vacancy" className={button.secondary}>
            <Plus size={18} strokeWidth={1.6} />
            Add
          </Link>
        )}
      </div>
      {groups.length === 0 && (
        <div className="flex flex-col items-start gap-3 px-2.5">
          <p>
            <span className="block font-medium">No vacancies yet.</span>{" "}
            <span className="text-muted">JobPilot shows vacancies here when your Claude finds them. You can also add one yourself.</span>
          </p>
          <Link href="/vacancies/new" prefetch={false} className={button.primary}>
            <Plus size={18} strokeWidth={1.6} />
            Add a vacancy
          </Link>
        </div>
      )}
      {groups.length > 0 && groups.length === mine.length && (
        <Note Icon={Check} title="Nothing needs a decision">
          <span className="block text-small">New vacancies appear after the next search.</span>
        </Note>
      )}
      {groups
        .filter((group) => !isDecided(group))
        .map(({ name, vacancies }) => (
          <section key={name} aria-labelledby={`group-${name}`}>
            <div className="flex items-center justify-between px-2.5 pt-2.5 pb-1 text-small">
              <h3 id={`group-${name}`} className="font-medium">
                {name === "open" ? "Not analyzed" : <Badge state={name as "apply"} />}
              </h3>
              <span className="text-muted">
                {vacancies.length}
                <span className="sr-only"> in this group</span>
              </span>
            </div>
            <Entries vacancies={vacancies} firstId={firstId} />
          </section>
        ))}
      {mine.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-line pt-2">
          {mine.map(({ name, vacancies }) => (
            <section key={name} aria-labelledby={`group-${name}`}>
              <Fold
                title={
                  <h3 id={`group-${name}`} className="font-medium">
                    {decided[name]}
                  </h3>
                }
                ids={vacancies.map(({ id }) => id)}
                firstId={firstId}
                isOpenAtFirst={name === "later"}
              >
                <Entries vacancies={vacancies} firstId={firstId} />
              </Fold>
            </section>
          ))}
        </div>
      )}
    </nav>
  );
}

function Entries({ vacancies, firstId }: { vacancies: ListedVacancy[]; firstId: string | undefined }) {
  return (
    <ul>
      {vacancies.map((vacancy) => (
        <li key={vacancy.id}>
          <VacancyLink id={vacancy.id} isFirst={vacancy.id === firstId}>
            <span dir="auto" className="outside-text font-medium">
              {vacancy.title}
            </span>
            <span className="text-small text-muted">
              <bdi className="outside-text">{companyName(vacancy.company)}</bdi>, added <LocalDay value={vacancy.created_at} />
            </span>
            <span className="text-small text-muted">
              <Status vacancy={vacancy} />
            </span>
          </VacancyLink>
        </li>
      ))}
    </ul>
  );
}

function Status({ vacancy }: { vacancy: ListedVacancy }) {
  const { analyses: analysis, decided_at: decidedAt } = vacancy;
  if (decidedAt) {
    return (
      <>
        {analysis ? `Claude: ${stateWord(analysis.recommendation)}. ${countBriefly(analysis)}` : "Not analyzed"}. Marked <LocalDay value={decidedAt} />
      </>
    );
  }
  if (!analysis) return <Badge state={vacancyState(vacancy)} />;
  return `${countBriefly(analysis)}${queueState(vacancy) === "queued" ? ". New analysis planned" : ""}`;
}
