import { EmptyState } from "~/components/EmptyState";
import { FormArea } from "~/components/FormArea";

/** Who changed what, in every race. */
export function ChangesPage() {
  return (
    <FormArea>
      <title>Change log · Administration</title>
      <EmptyState icon="log" title="Change log">
        The change log of everything comes in a later step.
      </EmptyState>
    </FormArea>
  );
}
