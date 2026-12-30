"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/auth/actions";

/** `requestId` names a connection that waits for this sign-in. */
export function LoginForm({ requestId }: { requestId: string | null }) {
  const [state, formAction, pending] = useActionState(signIn, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {requestId && <input type="hidden" name="authorization_id" value={requestId} />}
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
          className="border p-2"
        />
      </label>
      <p role="status">{state?.message}</p>
      <button disabled={pending} className="self-start border px-4 py-2">
        Sign in
      </button>
    </form>
  );
}
