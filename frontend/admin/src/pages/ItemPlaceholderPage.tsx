import { useOutletContext, useParams } from "react-router";
import { EmptyState } from "~/components/EmptyState";
import { FormArea } from "~/components/FormArea";
import { NotFoundPage } from "~/pages/NotFoundPage";
import type { EntityOutletContext } from "~/sections/EntityBrowser";

/** Stands in for the form of an item until the forms are built. */
export function ItemPlaceholderPage() {
  const { kind, items } = useOutletContext<EntityOutletContext>();
  const key = useParams()[kind.param];
  const item = items.find((candidate) => candidate.key === key);
  if (key !== undefined && item === undefined) {
    return <NotFoundPage />;
  }
  const title = item?.title ?? `New ${kind.one}`;
  return (
    <FormArea>
      <title>{`${title} · Administration`}</title>
      <EmptyState icon={kind.icon} title={title}>
        The form for this {kind.one} comes in a later step.
      </EmptyState>
    </FormArea>
  );
}
