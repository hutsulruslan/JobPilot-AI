import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/lib/profile/actions";

/**
 * Turns a request that got no answer, for example without a network, into a message. Otherwise the
 * error page would replace the form, and everything typed would be lost.
 */
export function stayOnFailure<Input>(action: (previous: ActionState, input: Input) => Promise<ActionState>) {
  return async (previous: ActionState, input: Input): Promise<ActionState> => {
    try {
      return await action(previous, input);
    } catch (error) {
      // Next.js reports a redirect as an error.
      unstable_rethrow(error);
      return {
        message: "JobPilot did not answer, so the change may not be saved. Check your connection and that you are signed in, then try again.",
      };
    }
  };
}
