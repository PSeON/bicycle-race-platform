import { useSyncExternalStore } from "react";
import type { UserOutput } from "~shared/apiTypes";
import { Dialog } from "~/components/Dialog";
import { SignInForm } from "~/components/SignInForm";
import { signInNeeded } from "~/signIn";

type SignInDialogProps = { readonly user: UserOutput };

/**
 * Opens when a request meets an expired session. After signing in, the request is sent again,
 * so the page and everything typed into it stay as they were.
 */
export function SignInDialog({ user }: SignInDialogProps) {
  const isOpen = useSyncExternalStore(signInNeeded.subscribe, signInNeeded.get);
  return (
    <Dialog isOpen={isOpen} title="Sign in again">
      <p>
        Your session has ended. Sign in to continue. Nothing on this page is
        lost.
      </p>
      <SignInForm previousUser={user} />
    </Dialog>
  );
}
