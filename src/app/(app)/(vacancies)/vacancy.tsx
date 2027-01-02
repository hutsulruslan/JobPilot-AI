import { CircleQuestionMark, Clock, CircleDashed, CircleX, Quote, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/badge";
import { button } from "@/components/button";
import { LocalTime } from "@/components/local-time";
import { pagePadding } from "@/components/page";
import { describeFact } from "@/lib/profile/present";
import { changedSince, countResults, vacancyState } from "@/lib/vacancies/present";
import { readConfirmedFacts, type FullVacancy } from "@/lib/vacancies/read";
import { countInvisible } from "@/lib/vacancies/source-text";
import { Evidence, type CitedFact } from "./evidence";
import { OriginalText } from "./original-text";

type Headings = { Title: "h1" | "h2"; Heading: "h2" | "h3" };
type Analysis = NonNullable<FullVacancy["analyses"]>;

export function Vacancy({ vacancy, Title, Heading }: { vacancy: FullVacancy } & Headings) {
  const analysis = vacancy.analyses;
  const { title, company, location, pay, description } = vacancy;
  const invisible = [title, company, location, pay, description].reduce((sum, text) => sum + countInvisible(text ?? ""), 0);

  return (
    <article className={`${pagePadding} flex animate-appear flex-col gap-4.5 icons:gap-5.5`}>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Title dir="auto" className="outside-text min-w-0 text-title font-medium">
            {vacancy.title}
          </Title>
          <span className="inline-flex rounded-full bg-surface py-1.75 pr-3.5 pl-2.75 text-base">
            <Badge state={vacancyState(vacancy)} />
          </span>
        </div>
        {(vacancy.company || analysis) && (
          <p className="text-muted">
            {vacancy.company && (
              <>
                <bdi className="outside-text">{vacancy.company}</bdi>
                {analysis && ". "}
              </>
            )}
            {analysis && (
              <>
                Analyzed by your Claude, <LocalTime value={analysis.created_at} />, {analysis.runs.trigger} run
              </>
            )}
          </p>
        )}
        {(location || pay) && (
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            <Detail name="Place" text={location} />
            <Detail name="Pay" text={pay} />
          </dl>
        )}
        {analysis && <p className="text-heading">{countResults(analysis)}.</p>}
      </header>
      {invisible > 0 && (
        <Note
          Icon={TriangleAlert}
          title={`This vacancy contains ${invisible} invisible ${invisible === 1 ? "character" : "characters"}.`}
          text="Claude may have read something that you cannot see. Such characters can hide text or change its direction."
        />
      )}
      {analysis ? (
        <AnalysisDetails vacancy={vacancy} analysis={analysis} Heading={Heading} />
      ) : (
        <>
          <OriginalText vacancy={vacancy} />
          <MissingAnalysis vacancy={vacancy} />
        </>
      )}
    </article>
  );
}

/** What the source says outside the text. Nothing when it does not say it. */
function Detail({ name, text }: { name: string; text: string | null }) {
  if (!text) return null;

  return (
    <div className="flex min-w-0 gap-2">
      <dt className="text-muted">{name}</dt>
      <dd dir="auto" className="outside-text min-w-0">
        {text}
      </dd>
    </div>
  );
}

function Note({ Icon, title, text }: { Icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-card bg-surface px-4 py-3.5">
      <Icon size={18} strokeWidth={1.6} className="mt-0.5 shrink-0" />
      <p>
        <span className="block font-medium">{title}</span> <span className="text-muted">{text}</span>
      </p>
    </div>
  );
}

/** Why there is no analysis, and what happens next. */
function MissingAnalysis({ vacancy }: { vacancy: FullVacancy }) {
  const { Icon, why, next } = explainMissingAnalysis(vacancy);
  return <Note Icon={Icon} title={why} text={next} />;
}

function explainMissingAnalysis(vacancy: FullVacancy) {
  switch (vacancyState(vacancy)) {
    case "queued":
      return { Icon: Clock, why: "This vacancy waits for a run.", next: "The next run takes the oldest waiting vacancies first." };
    case "analyzing":
      return {
        Icon: CircleDashed,
        why: "A run has taken this vacancy, and Claude is working on it.",
        next: "Reload the page later to see the analysis.",
      };
    case "stalled":
      return {
        Icon: TriangleAlert,
        why: "The run stopped before it saved this vacancy.",
        next: vacancy.attempts >= 3 ? "This was the third try, so the next run marks it as failed." : "The next run takes it again.",
      };
    default:
      return vacancy.refused_saves >= 3
        ? {
            Icon: CircleX,
            why: "JobPilot refused the analysis three times, because it was incomplete or cited facts that you have not confirmed.",
            next: "No run takes this vacancy again.",
          }
        : { Icon: CircleX, why: "Three runs stopped before they saved this vacancy.", next: "No run takes it again." };
  }
}

async function AnalysisDetails({ vacancy, analysis, Heading }: { vacancy: FullVacancy; analysis: Analysis } & Pick<Headings, "Heading">) {
  const confirmed = await readConfirmedFacts();

  // The database stores ids as Claude wrote them, also in capitals or twice.
  const matches = analysis.matches.map(({ requirement, explanation, profile_item_ids }) => ({
    requirement,
    explanation,
    factIds: [...new Set(profile_item_ids.map((id) => id.toLowerCase()))],
  }));
  const facts = [...new Set(matches.flatMap((match) => match.factIds))].map((id): CitedFact => {
    const fact = confirmed.get(id);
    if (!fact) return { id, known: null };
    return {
      id,
      known: { kind: fact.kind, title: fact.title, description: describeFact(fact), hasChanged: changedSince(analysis.runs, fact) },
    };
  });
  const titles = (ids: string[]) =>
    ids.map((id) => confirmed.get(id)?.title ?? "evidence that is no longer available").join(", ");
  const { gaps, uncertainties } = analysis;

  return (
    <>
      <a href="#original" className={`${button.secondary} self-start`}>
        <Quote size={18} strokeWidth={1.6} />
        Compare with the original
      </a>
      <Evidence
        matches={matches}
        gaps={gaps}
        facts={facts}
        notCited={confirmed.size - facts.filter((fact) => fact.known).length}
      />
      {uncertainties.length > 0 && (
        <section aria-labelledby="questions" className="flex flex-col gap-3">
          <Heading id="questions" className="text-small font-medium text-muted">
            Worth asking the employer
          </Heading>
          <ul className="flex flex-col gap-3">
            {uncertainties.map((question, index) => (
              <li key={index} className="flex gap-2.5">
                <CircleQuestionMark size={18} strokeWidth={1.6} className="mt-0.5 shrink-0 text-muted" />
                <span dir="auto" className="outside-text min-w-0">
                  {question}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* The full source next to everything Claude considered, so that the user can spot an omission. */}
      <section aria-labelledby="original" className="@container flex flex-col gap-3">
        <div>
          <Heading id="original" tabIndex={-1} className="scroll-mt-4 text-heading font-medium outline-none">
            Check it against the original
          </Heading>
          <p className="text-muted">If the vacancy asks for something that is not in these lists, Claude did not consider it.</p>
        </div>
        <div className="grid items-start gap-3 @min-[50rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <OriginalText vacancy={vacancy} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] items-start gap-3">
            <Considered
              name="Matches"
              dot="size-3 bg-ink"
              items={matches.map(({ requirement, factIds }) => ({ text: requirement, detail: titles(factIds) }))}
            />
            {(gaps.length > 0 || uncertainties.length > 0) && (
              <div className="flex flex-col gap-3">
                <Considered name="Gaps" dot="size-3.75 border-[1.5px] border-ink" items={gaps.map((text) => ({ text }))} />
                <Considered name="Questions" dot="m-0.75 size-1.5 bg-ink" items={uncertainties.map((text) => ({ text }))} />
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function Considered({ name, dot, items }: { name: string; dot: string; items: { text: string; detail?: string }[] }) {
  if (items.length === 0) return null;

  return (
    <div className="card">
      <p id={`considered-${name}`} className="text-small font-medium text-muted">
        {name}, {items.length}
      </p>
      <ul aria-labelledby={`considered-${name}`} className="flex flex-col gap-3.5">
        {items.map(({ text, detail }, index) => (
          <li key={index} className="flex gap-3">
            <span aria-hidden="true" className="w-3 shrink-0 pt-1.25">
              <span className={`block rounded-full ${dot}`} />
            </span>
            <div className="min-w-0">
              <p dir="auto" className="outside-text font-medium">
                {text}
              </p>
              {detail && (
                <p dir="auto" className="outside-text text-node text-muted">
                  {detail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
