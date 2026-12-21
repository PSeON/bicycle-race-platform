import { useLoaderData } from 'react-router';
import { teams } from '~/entityKinds';
import type { Listed } from '~/entityKinds';
import { canManageRaces } from '~/permissions';
import { EntityBrowser } from '~/sections/EntityBrowser';
import { useUser } from '~/session';

/** The list of teams beside the form of the open one. */
export function TeamsLayout() {
  const { items } = useLoaderData<Listed<unknown>>();
  const user = useUser();
  return <EntityBrowser kind={teams} items={items} canChange={canManageRaces(user.role)} />;
}
