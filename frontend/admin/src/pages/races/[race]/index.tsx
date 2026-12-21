import { Navigate, useLocation } from "react-router";
import { EmptyState } from "~/components/EmptyState";
import { useUser } from "~/session";

/** The details of a race. Commissaires go to the results, which is what they change. */
export function RaceDetailsPage() {
  const user = useUser();
  const { search } = useLocation();
  if (user.role === "commissaire") {
    return <Navigate to={`results${search}`} replace />;
  }
  return (
    <EmptyState icon="flag" title="Race details">
      The details, publishing and progress of the race come in a later step.
    </EmptyState>
  );
}
