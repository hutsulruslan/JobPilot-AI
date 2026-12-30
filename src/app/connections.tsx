import { displayName } from "@/lib/connections/request";
import type { createClient } from "@/lib/supabase/server";
import { DisconnectButton } from "./disconnect-button";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function Connections({ supabase }: { supabase: Supabase }) {
  const { data: grants, error } = await supabase.auth.oauth.listGrants();
  if (error) console.error("Listing connections failed:", error.code, error.status);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">Connected applications</h2>
      {error && <p>JobPilot could not load your connections. Try again later.</p>}
      {grants?.length === 0 && <p>No application is connected.</p>}
      <ul className="flex flex-col gap-2">
        {grants?.map(({ client, granted_at }) => (
          <li key={client.id} className="flex items-center justify-between gap-2 border p-4">
            <span>
              <bdi>{displayName(client.name)}</bdi>, connected on {granted_at.slice(0, 10)}
            </span>
            <DisconnectButton clientId={client.id} name={displayName(client.name)} />
          </li>
        ))}
      </ul>
      {Boolean(grants?.length) && <p>After you disconnect, access that is already open ends within one hour.</p>}
    </section>
  );
}
