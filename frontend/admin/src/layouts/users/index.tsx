import { useLoaderData } from 'react-router';
import { users } from '~/entityKinds';
import type { Listed } from '~/entityKinds';
import { EntityBrowser } from '~/sections/EntityBrowser';

/** The list of accounts beside the form of the open one. */
export function UsersLayout() {
  const { items } = useLoaderData<Listed<unknown>>();
  return <EntityBrowser kind={users} items={items} canChange canDelete={false} />;
}
