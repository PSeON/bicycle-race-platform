import { isRouteErrorResponse, useRouteError } from "react-router";
import { ApiProblemError } from "~/adminApi";
import { ProblemPage } from "~/pages/ProblemPage";

/** Shows what went wrong while opening a page. */
export function RouteProblem() {
  const error = useRouteError();
  if (error instanceof ApiProblemError) {
    return (
      <ProblemPage
        isNotFound={error.problem.kind === "notFound"}
        message={error.problem.message}
      />
    );
  }
  return (
    <ProblemPage
      isNotFound={isRouteErrorResponse(error) && error.status === 404}
    />
  );
}
