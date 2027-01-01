import { changedSince, countResults, vacancyState } from "@/lib/vacancies/present";
import { readConfirmedFacts, type FullVacancy } from "@/lib/vacancies/read";
import { Badge } from "./badge";
import { LocalTime } from "./local-time";
import { OriginalText } from "./original-text";

type Headings = { Title: "h1" | "h2"; Heading: "h2" | "h3" };
type Analysis = NonNullable<FullVacancy["analyses"]>;

export function Vacancy({ vacancy, Title, Heading }: { vacancy: FullVacancy } & Headings) {
  const analysis = vacancy.analyses;

  return (
    <article className="@container flex flex-col gap-6 px-4 py-5 wide:px-8 wide:py-7">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Title dir="auto" className="outside-text text-title font-medium">
            {vacancy.title}
          </Title>
          <Badge state={vacancyState(vacancy)} />
        </div>
        {vacancy.company && (
          <p dir="auto" className="outside-text text-muted">
            {vacancy.company}
          </p>
        )}
        {analysis && (
          <>
            <p className="text-heading">{countResults(analysis.matches.length, analysis.gaps.length)}.</p>
            <p className="text-small text-muted">
              Analyzed by your Claude, <LocalTime value={analysis.created_at} />
            </p>
          </>
        )}
      </header>
      {analysis ? (
        // The analysis beside the original text, so that each claim can be compared with it.
        <div className="grid items-start gap-6 @min-[50rem]:grid-cols-2">
          <AnalysisDetails analysis={analysis} Heading={Heading} />
          <OriginalText text={vacancy.description} url={vacancy.url} Heading={Heading} />
        </div>
      ) : (
        <>
          <p className="rounded-card bg-surface p-4">{explainMissingAnalysis(vacancy)}</p>
          <OriginalText text={vacancy.description} url={vacancy.url} Heading={Heading} />
        </>
      )}
    </article>
  );
}

/** Why there is no analysis, and what happens next. */
function explainMissingAnalysis(vacancy: FullVacancy) {
  switch (vacancyState(vacancy)) {
    case "queued":
      return "This vacancy waits for a run. The next run takes the oldest waiting vacancies first.";
    case "analyzing":
      return "A run has taken this vacancy, and Claude is working on it. Reload the page later to see the analysis.";
    case "stalled":
      return vacancy.attempts >= 3
        ? "The run stopped before it saved this vacancy. This was the third try, so the next run marks it as failed."
        : "The run stopped before it saved this vacancy. The next run takes it again.";
    default:
      return vacancy.refused_saves >= 3
        ? "JobPilot refused the analysis three times, because it was incomplete or cited facts that you have not confirmed. No run takes this vacancy again."
        : "Three runs stopped before they saved this vacancy. No run takes it again.";
  }
}

async function AnalysisDetails({ analysis, Heading }: { analysis: Analysis; Heading: Headings["Heading"] }) {
  const facts = await readConfirmedFacts();

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <Heading className="text-heading font-medium">Supported requirements</Heading>
        {analysis.matches.length === 0 && <p>No requirement is supported by your confirmed facts.</p>}
        <ul className="flex flex-col gap-3">
          {analysis.matches.map((match, index) => (
            <li key={index} className="flex flex-col gap-1 rounded-card bg-surface p-4">
              <p dir="auto" className="outside-text font-medium">
                {match.requirement}
              </p>
              <p dir="auto" className="outside-text text-muted">
                {match.explanation}
              </p>
              <p className="mt-2 border-t border-line pt-2 text-small text-muted">Your facts</p>
              <ul className="flex flex-col gap-1">
                {/* The database stores ids as Claude wrote them, also in capitals or twice. */}
                {[...new Set(match.profile_item_ids.map((id) => id.toLowerCase()))].map((id) => {
                  const fact = facts.get(id);
                  return (
                    <li key={id}>
                      {fact ? (
                        <>
                          <bdi>{fact.title}</bdi> <span className="text-small text-muted">({fact.kind})</span>
                          {changedSince(analysis.runs, fact) && (
                            <span className="block text-small text-muted">
                              This fact has changed since the analysis, so the explanation may not fit it any more.
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted">This evidence is no longer available.</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <Heading className="text-heading font-medium">Gaps</Heading>
        {analysis.gaps.length === 0 && <p>Claude found no gaps.</p>}
        <ul className="flex flex-col gap-3">
          {analysis.gaps.map((gap, index) => (
            <li key={index} dir="auto" className="outside-text rounded-card border border-dashed border-control p-4">
              {gap}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <Heading className="text-heading font-medium">Open questions</Heading>
        {analysis.uncertainties.length === 0 && <p>Claude has no open questions.</p>}
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {analysis.uncertainties.map((question, index) => (
            <li key={index} dir="auto" className="outside-text">
              {question}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
