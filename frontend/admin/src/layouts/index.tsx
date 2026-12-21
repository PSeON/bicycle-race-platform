import './index.scss';
import { Outlet, useLoaderData } from 'react-router';
import type { UserOutput } from '~shared/apiTypes';
import { AppBar } from '~/components/AppBar';
import { EntityTree } from '~/components/EntityTree';
import { NewReleaseDialog } from '~/components/NewReleaseDialog';
import { SignInDialog } from '~/components/SignInDialog';

/** The workspace around every page of the signed-in user: app bar, tree of types, and content. */
export function WorkspaceLayout() {
  const user = useLoaderData<UserOutput>();
  return (
    <div className="WorkspaceLayout">
      <div className="WorkspaceLayout-bar">
        <AppBar user={user} />
      </div>
      <EntityTree role={user.role} />
      <main className="WorkspaceLayout-content">
        <Outlet />
      </main>
      <SignInDialog user={user} />
      <NewReleaseDialog />
    </div>
  );
}
