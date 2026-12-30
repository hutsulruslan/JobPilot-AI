import { parseRequestId } from "@/lib/connections/request";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const requestId = parseRequestId((await searchParams).authorization_id);

  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">JobPilot AI</h1>
      <LoginForm requestId={requestId} />
    </main>
  );
}
