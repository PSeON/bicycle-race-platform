import { Link } from "react-router";
import { Notice } from "~/atoms/Notice";

type ProblemPageProps = {
  readonly isNotFound: boolean;
  /** What the server said, if it said something useful. */
  readonly message?: string | undefined;
};

/** Shown instead of a page that does not exist or could not be loaded. */
export function ProblemPage({ isNotFound, message }: ProblemPageProps) {
  const title = isNotFound ? "Not found" : "This page could not be loaded";
  return (
    <>
      <title>{`${title} · Administration`}</title>
      <Notice kind="error" title={title}>
        <span>
          {message ??
            (isNotFound
              ? "It may have been deleted, or the address is wrong."
              : "Check your connection, then try again.")}{" "}
          {isNotFound ? (
            <Link to="/">Go to the start</Link>
          ) : (
            // An empty address means this page, loaded again from the start.
            <a href="">Try again</a>
          )}
        </span>
      </Notice>
    </>
  );
}
