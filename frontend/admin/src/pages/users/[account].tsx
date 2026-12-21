import { useLocation, useParams, useRouteLoaderData } from 'react-router';
import type { AccountOutput } from '~shared/apiTypes';
import { PublicationLabel } from '~/atoms/PublicationLabel';
import { FormArea } from '~/components/FormArea';
import { FormHeader } from '~/components/FormHeader';
import type { FormValues } from '~/editForm';
import { users, type Listed } from '~/entityKinds';
import { roleNames } from '~/labels';
import { NotFoundPage } from '~/pages/NotFoundPage';
import { RecordForm, type RecordField } from '~/sections/RecordForm';
import { UserAccess } from '~/sections/UserAccess';
import { useUser } from '~/session';

const nameField: RecordField = {
  name: 'name',
  label: 'Name',
  hint: 'The change log shows it beside everything they do.',
  maxLength: 100,
  missing: 'Name the user.',
};

const usernameField: RecordField = {
  name: 'username',
  label: 'Username',
  hint: 'For signing in. It cannot be changed later.',
  maxLength: 50,
  missing: 'Choose a username.',
  format: {
    pattern: /^[A-Za-z0-9._-]{3,}$/,
    message: 'Use at least three letters, digits, dots, hyphens or underscores.',
  },
};

const passwordField: RecordField = {
  name: 'password',
  label: 'First password',
  hint: 'At least 12 characters. Give it to them yourself. They must choose their own when they first sign in.',
  type: 'password',
  maxLength: 200,
  isWide: true,
  missing: 'Choose a first password.',
  format: { pattern: /^.{12,}$/, message: 'Use at least 12 characters.' },
};

function roleField(roles: readonly AccountOutput['role'][]): RecordField {
  return {
    name: 'role',
    label: 'Role',
    options: roles.map(role => ({ value: role, label: roleNames[role] })),
  };
}

function toNewBody(values: FormValues) {
  return {
    name: values.name?.trim() ?? '',
    username: values.username?.trim() ?? '',
    role: values.role ?? 'commissaire',
    password: values.password ?? '',
  };
}

function toChanges(values: FormValues) {
  return { intent: 'save', body: { name: values.name?.trim() ?? '' } };
}

/** The account of one user, or of a new one. */
export function AccountPage() {
  const me = useUser();
  const listed = useRouteLoaderData<Listed<AccountOutput>>(users.path);
  const key = useParams()[users.param];
  const { search } = useLocation();
  const record = key === undefined ? undefined : listed?.records.get(key);
  if (key !== undefined && record === undefined) {
    return <NotFoundPage />;
  }
  const isAdmin = me.role === 'admin';
  const title = record?.name ?? `New ${users.one}`;
  const saved: FormValues =
    record === undefined
      ? { name: '', username: '', role: 'commissaire', password: '' }
      : { name: record.name, username: record.username, role: record.role };
  return (
    <FormArea>
      <title>{`${title} · Administration`}</title>
      <FormHeader
        listTitle={users.title}
        listTo={`/${users.path}${search}`}
        title={title}
        labels={record?.isActive === false && <PublicationLabel state="deactivated" />}
      />
      {isAdmin && record !== undefined && record.role !== 'admin' && (
        <UserAccess key={record.id} account={record} />
      )}
      <RecordForm
        // Starts again from the saved values after each save.
        key={JSON.stringify([key, saved])}
        title="Account"
        description={
          record === undefined
            ? isAdmin
              ? 'Organisers set up and run their own races. Commissaires record the results of the races they are chosen for.'
              : 'Commissaires record the results of the races they are chosen for. Choose them in the details of a race.'
            : 'What the user may do depends on the role, which cannot be changed.'
        }
        fields={
          record === undefined
            ? [
                nameField,
                usernameField,
                roleField(isAdmin ? ['commissaire', 'organiser'] : ['commissaire']),
                passwordField,
              ]
            : [
                nameField,
                { name: 'username', label: 'Username', isFixed: true },
                { ...roleField([record.role]), isFixed: true },
              ]
        }
        saved={saved}
        isNew={record === undefined}
        toBody={record === undefined ? toNewBody : toChanges}
        method="PATCH"
        readOnlyReason={
          record === undefined || isAdmin ? null : 'Only the administrator changes accounts.'
        }
      />
    </FormArea>
  );
}
