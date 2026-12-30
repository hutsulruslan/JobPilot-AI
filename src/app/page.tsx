import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/auth/actions";
import { Connections } from "./connections";

const tables = [
  { name: "profile_items", label: "Profile items" },
  { name: "vacancies", label: "Vacancies" },
  { name: "analyses", label: "Analyses" },
  { name: "runs", label: "Runs" },
] as const;

export default async function HomePage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // No user filter on purpose: RLS decides which rows are counted.
  const counts = await Promise.all(
    tables.map(async ({ name, label }) => {
      const { count, error } = await supabase.from(name).select("*", { count: "exact", head: true });
      if (error) throw new Error(`Could not count ${name}`, { cause: error });
      return { label, count };
    }),
  );

  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">JobPilot AI</h1>
      <p>Signed in as {data.claims.email}</p>
      <dl className="grid grid-cols-2 gap-2">
        {counts.map(({ label, count }) => (
          <div key={label} className="border p-4">
            <dt>{label}</dt>
            <dd className="text-2xl">{count}</dd>
          </div>
        ))}
      </dl>
      <Connections supabase={supabase} />
      <form action={signOut}>
        <button className="border px-4 py-2">Sign out</button>
      </form>
    </main>
  );
}
