import { redirect } from "next/navigation";
import { button } from "@/components/button";
import { Toast } from "@/components/toast";
import { createClient } from "@/lib/supabase/server";
import { Menu } from "./menu";

/** The menu around every page for signed-in users. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Only a friendly redirect. RLS protects the data, and every action uses the session itself.
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <div className="min-h-dvh max-icons:pb-16 icons:grid icons:grid-cols-[4rem_minmax(0,1fr)] names:grid-cols-[13.5rem_minmax(0,1fr)]">
      <a href="#content" className={`${button.primary} skip-link`}>
        Skip the menu
      </a>
      <Menu />
      <main id="content" tabIndex={-1} className="min-w-0 outline-none">
        {children}
      </main>
      <Toast />
    </div>
  );
}
