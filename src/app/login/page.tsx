import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">JobPilot AI</h1>
      <LoginForm />
    </main>
  );
}
