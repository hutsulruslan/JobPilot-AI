import type { Metadata } from "next";
import { Badge } from "@/components/badge";
import { LocalTime } from "@/components/local-time";
import { Page } from "@/components/page";
import { displayName } from "@/lib/connections/request";
import { createClient } from "@/lib/supabase/server";
import { readLatestRun } from "@/lib/vacancies/read";
import { DisconnectButton } from "./disconnect-button";

export const metadata: Metadata = { title: "Connections" };

export default async function ConnectionsPage() {
  const supabase = await createClient();
  const [{ data: grants, error }, run] = await Promise.all([supabase.auth.oauth.listGrants(), readLatestRun()]);
  if (error) console.error("Listing connections failed:", error.code, error.status);
  const isConnected = Boolean(grants?.length);

  return (
    <Page title="Connections">
      <p className="text-muted">Your own Claude does the analysis. JobPilot never asks for its password or key.</p>
      <div className="beside">
        <section aria-labelledby="applications" className="card">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="applications" className="text-heading font-medium">
              Connected applications
            </h2>
            {isConnected && <Badge state="connected" />}
          </div>
          {error && <p role="alert">JobPilot could not load your connections. Try again later.</p>}
          {grants?.length === 0 && (
            <div>
              <p>No application is connected.</p>
              <p className="text-muted">Vacancies are analyzed only after you connect one.</p>
            </div>
          )}
          {isConnected && (
            <>
              <ul>
                {grants?.map(({ client, granted_at }) => (
                  <li
                    key={client.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-line py-3 not-first:border-t"
                  >
                    <p className="min-w-0 text-muted">
                      <bdi className="font-medium text-ink">{displayName(client.name)}</bdi>, connected on{" "}
                      <LocalTime value={granted_at} />
                    </p>
                    <DisconnectButton clientId={client.id} name={displayName(client.name)} />
                  </li>
                ))}
              </ul>
              <p className="text-small text-muted">
                After you disconnect, its runs stop, and access that is already open ends within one hour. Your facts,
                vacancies and analyses stay.
              </p>
            </>
          )}
        </section>
        <section aria-labelledby="latest-request" className="card">
          <h2 id="latest-request" className="text-heading font-medium">
            Latest request
          </h2>
          {run ? (
            <div>
              <p>
                Vacancies were last requested <LocalTime value={run.started_at} />.
              </p>
              <p className="text-small text-muted">Reported by Claude as {run.trigger}</p>
            </div>
          ) : (
            <p>Vacancies have never been requested.</p>
          )}
        </section>
      </div>
    </Page>
  );
}
