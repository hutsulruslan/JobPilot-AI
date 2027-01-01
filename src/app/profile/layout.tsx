import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { createClient } from "@/lib/supabase/server";

export default async function ProfileLayout({ children }: LayoutProps<"/profile">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <>
      <Header section="Profile" email={data.claims.email} />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-5 wide:py-7">{children}</main>
    </>
  );
}
