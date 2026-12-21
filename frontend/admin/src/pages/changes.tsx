import "./changes.scss";
import { useLoaderData } from "react-router";
import type { ChangesOutput } from "~shared/apiTypes";
import { FormArea } from "~/components/FormArea";
import { ChangeLog } from "~/sections/ChangeLog";
import { useUser } from "~/session";

/** Who changed what, in every race and in the teams, riders and series they share. */
export function ChangesPage() {
  const first = useLoaderData<ChangesOutput>();
  const user = useUser();
  return (
    <FormArea>
      <title>Change log · Administration</title>
      <header className="ChangesPage-header">
        <h1 className="ChangesPage-title">Change log</h1>
        <p className="ChangesPage-description">
          {user.role === "organiser"
            ? "Every change, newest first, including those of deleted races. Fans never see it."
            : "Every change to published races, newest first. Fans never see it."}
        </p>
      </header>
      <ChangeLog
        key={first.changes[0]?.id ?? 0}
        first={first}
        path="/changes"
        showsRace
      />
    </FormArea>
  );
}
