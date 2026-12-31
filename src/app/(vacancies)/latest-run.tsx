import { runState } from "@/lib/vacancies/present";
import type { Run } from "@/lib/vacancies/read";
import { Badge } from "./badge";
import { LocalTime } from "./local-time";

export function LatestRun({ run }: { run: Run | null }) {
  const state = run && runState(run);

  return (
    <section aria-labelledby="latest-run" className="flex flex-col gap-2 rounded-card bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="latest-run" className="text-heading font-medium">
          Latest run
        </h2>
        {state && <Badge state={state} />}
      </div>
      {run && state ? (
        <>
          <Result run={run} />
          {state === "stalled" && (
            <p>
              Nothing arrived for 30 minutes. The next run takes the open vacancies again, except those that already
              had three tries. Saved results stay.
            </p>
          )}
          {state === "failed" && (
            <p>This run was interrupted. What it did not save waits for the next run, or failed after three tries.</p>
          )}
          <p className="text-small text-muted">
            Started <LocalTime value={run.started_at} />, reported by Claude as {run.trigger}
          </p>
        </>
      ) : (
        <p>No run yet. A run starts when your Claude asks JobPilot for vacancies: on a schedule, or when you ask it to.</p>
      )}
    </section>
  );
}

function Result({ run }: { run: Run }) {
  if (run.claimed_count === 0) return <p>Nothing was waiting.</p>;

  return (
    <>
      <div aria-hidden="true" className="flex h-1.5 gap-1">
        {Array.from({ length: run.claimed_count }, (_, index) => (
          <span
            key={index}
            className={`max-w-18 flex-1 rounded-full border ${
              index < run.analyzed_count
                ? "border-ink bg-ink"
                : index < run.analyzed_count + run.failed_count
                  ? "border-fail bg-fail"
                  : "border-muted"
            }`}
          />
        ))}
      </div>
      <p>
        {run.analyzed_count} of {run.claimed_count} saved, {run.failed_count || "none"} failed
      </p>
    </>
  );
}
