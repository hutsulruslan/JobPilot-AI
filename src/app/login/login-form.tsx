"use client";

import { useActionState } from "react";
import { button } from "@/components/button";
import { signIn } from "@/lib/auth/actions";

const field = "min-h-11 rounded-control border border-control bg-quote px-3 text-base font-normal";

/** `requestId` names a connection that waits for this sign-in. */
export function LoginForm({ requestId }: { requestId: string | null }) {
  const [state, formAction, pending] = useActionState(signIn, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {requestId && <input type="hidden" name="authorization_id" value={requestId} />}
      <label className="flex flex-col gap-1 font-medium">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state?.email}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1 font-medium">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={field}
        />
      </label>
      <p role="status">{state?.message}</p>
      <button disabled={pending} className={`${button.primary} self-start`}>
        Sign in
      </button>
    </form>
  );
}
