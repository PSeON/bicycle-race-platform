import { useLoaderData } from 'react-router';
import { races } from '~/entityKinds';
import type { Listed } from '~/entityKinds';
import { canManageRaces } from '~/permissions';
import { EntityBrowser } from '~/sections/EntityBrowser';
import { useUser } from '~/session';

/** The list of races beside the form of the open one. */
export function RacesLayout() {
  const { items } = useLoaderData<Listed<unknown>>();
  const user = useUser();
  return <EntityBrowser kind={races} items={items} canChange={canManageRaces(user.role)} />;
}
