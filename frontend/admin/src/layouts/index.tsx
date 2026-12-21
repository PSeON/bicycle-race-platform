import "./index.scss";
import { Outlet, useLoaderData } from "react-router";
import type { UserOutput } from "~shared/apiTypes";
import { AppBar } from "~/components/AppBar";
import { NewReleaseDialog } from "~/components/NewReleaseDialog";
import { SignInDialog } from "~/components/SignInDialog";

/** The frame around every page of the signed-in user. */
export function WorkspaceLayout() {
  const user = useLoaderData<UserOutput>();
  return (
    <div className="WorkspaceLayout">
      <AppBar user={user} />
      <main className="WorkspaceLayout-content">
        <Outlet />
      </main>
      <SignInDialog user={user} />
      <NewReleaseDialog />
    </div>
  );
}
