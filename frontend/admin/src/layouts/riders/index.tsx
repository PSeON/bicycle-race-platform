import { useLoaderData } from "react-router";
import { riders } from "~/entityKinds";
import type { ListItem } from "~/listView";
import { EntityBrowser } from "~/sections/EntityBrowser";
import { useUser } from "~/session";

/** The list of riders beside the form of the open one. */
export function RidersLayout() {
  const items = useLoaderData<ListItem[]>();
  const user = useUser();
  return (
    <EntityBrowser
      kind={riders}
      items={items}
      canChange={user.role === "organiser"}
    />
  );
}
