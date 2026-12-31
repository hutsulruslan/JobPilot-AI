import { SimplePage } from "@/components/simple-page";
import { parseRequestId } from "@/lib/connections/request";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const requestId = parseRequestId((await searchParams).authorization_id);

  return (
    <SimplePage title="Sign in">
      <LoginForm requestId={requestId} />
    </SimplePage>
  );
}
