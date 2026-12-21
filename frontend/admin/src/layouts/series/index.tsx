import { useLoaderData } from 'react-router';
import { series } from '~/entityKinds';
import type { Listed } from '~/entityKinds';
import { canManageRaces } from '~/permissions';
import { EntityBrowser } from '~/sections/EntityBrowser';
import { useUser } from '~/session';

/** The list of series beside the form of the open one. */
export function SeriesLayout() {
  const { items } = useLoaderData<Listed<unknown>>();
  const user = useUser();
  return <EntityBrowser kind={series} items={items} canChange={canManageRaces(user.role)} />;
}
