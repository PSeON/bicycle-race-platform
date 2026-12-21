import { EmptyState } from "~/components/EmptyState";

/** Stands in for the tabs of a race that are not built yet. */
export function RaceTabPlaceholderPage() {
  return (
    <EmptyState icon="flag" title="Not built yet">
      This part of the race comes in a later step.
    </EmptyState>
  );
}
