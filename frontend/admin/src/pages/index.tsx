import { Notice } from "~/atoms/Notice";
import { roleNames } from "~/labels";
import { useUser } from "~/session";

/** The start of the workspace. */
export function HomePage() {
  const user = useUser();
  return (
    <>
      <title>Administration</title>
      <Notice title={`Signed in as ${user.name}, ${roleNames[user.role]}`}>
        The workspace with races, teams, riders and the change log comes next.
      </Notice>
    </>
  );
}
