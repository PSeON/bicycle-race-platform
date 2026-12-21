import "./SignInForm.scss";
import { useFetcher } from "react-router";
import type { UserOutput } from "~shared/apiTypes";
import { Button } from "~/atoms/Button";
import { Field } from "~/atoms/Field";
import { Notice } from "~/atoms/Notice";
import { TextField } from "~/atoms/TextField";
import type { SignInAnswer } from "~/session";

type SignInFormProps =
  /** On the sign-in page: the page to open afterwards. */
  | { readonly next: string; readonly previousUser?: never }
  /** In the dialog of an expired session: who was signed in before. */
  | { readonly next?: never; readonly previousUser: UserOutput };

/** Username and password. Both the sign-in page and the dialog of an expired session use it. */
export function SignInForm({ next, previousUser }: SignInFormProps) {
  const fetcher = useFetcher<SignInAnswer>();
  const isSending = fetcher.state !== "idle";
  const failure = fetcher.data?.status === "failed" ? fetcher.data : null;
  return (
    <fetcher.Form className="SignInForm" method="post" action="/sign-in">
      {next !== undefined && <input type="hidden" name="next" value={next} />}
      {previousUser !== undefined && (
        <>
          <input type="hidden" name="previousName" value={previousUser.name} />
          <input type="hidden" name="previousRole" value={previousUser.role} />
        </>
      )}
      {failure !== null && <Notice kind="error">{failure.message}</Notice>}
      <Field label="Username">
        {(control) => (
          <TextField
            {...control}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        )}
      </Field>
      <Field label="Password">
        {(control) => (
          <TextField
            {...control}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        )}
      </Field>
      <Button type="submit" look="primary" disabled={isSending}>
        {isSending ? "Signing in…" : "Sign in"}
      </Button>
    </fetcher.Form>
  );
}
