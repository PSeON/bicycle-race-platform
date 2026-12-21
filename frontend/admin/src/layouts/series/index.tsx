import { useLoaderData } from "react-router";
import { series } from "~/entityKinds";
import type { ListItem } from "~/listView";
import { EntityBrowser } from "~/sections/EntityBrowser";
import { useUser } from "~/session";

/** The list of series beside the form of the open one. */
export function SeriesLayout() {
  const items = useLoaderData<ListItem[]>();
  const user = useUser();
  return (
    <EntityBrowser
      kind={series}
      items={items}
      canChange={user.role === "organiser"}
    />
  );
}
