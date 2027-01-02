import { unstable_rethrow } from "next/navigation";

/**
 * Turns a request that got no answer, for example without a network, into a message. Otherwise the
 * error page would replace the form, and everything typed would be lost.
 *
 * An action that leads to another page never returns here. `onRedirect` runs then.
 */
export function stayOnFailure<State, Input>(action: (previous: State, input: Input) => Promise<State>, onRedirect?: () => void) {
  return async (previous: State, input: Input): Promise<State | { message: string }> => {
    try {
      return await action(previous, input);
    } catch (error) {
      // Next.js reports a redirect as an error.
      try {
        unstable_rethrow(error);
      } catch (redirect) {
        onRedirect?.();
        throw redirect;
      }
      return {
        message: "JobPilot did not answer, so the change may not be saved. Check your connection and that you are signed in, then try again.",
      };
    }
  };
}
