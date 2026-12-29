"use client";

import { useActionState } from "react";
import { authenticate } from "@/lib/auth/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(authenticate, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state?.email}
          className="border p-2"
        />
      </label>
      <label className="flex flex-col gap-1">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          className="border p-2"
        />
      </label>
      <p role="status">{state?.message}</p>
      <div className="flex gap-2">
        <button name="intent" value="sign-in" disabled={pending} className="border px-4 py-2">
          Sign in
        </button>
        <button name="intent" value="sign-up" disabled={pending} className="border px-4 py-2">
          Create account
        </button>
      </div>
    </form>
  );
}
