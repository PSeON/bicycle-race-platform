import { useRouteError } from 'react-router';
import { NotFoundError } from '~/notFoundError';
import { ProblemPage } from '~/pages/ProblemPage';

/** Shows what went wrong while opening a page. */
export function RouteProblem() {
  const error = useRouteError();
  return <ProblemPage isNotFound={error instanceof NotFoundError} />;
}
