import { useLocation, useParams, useRouteLoaderData } from 'react-router';
import type { TeamListItem } from '~shared/apiTypes';
import { FormArea } from '~/components/FormArea';
import { FormHeader } from '~/components/FormHeader';
import { teams, type Listed } from '~/entityKinds';
import type { FormValues } from '~/editForm';
import { NotFoundPage } from '~/pages/NotFoundPage';
import { whyLocked } from '~/permissions';
import { RecordForm, type RecordField } from '~/sections/RecordForm';

const fields: readonly RecordField[] = [
  {
    name: 'name',
    label: 'Name',
    maxLength: 100,
    isWide: true,
    missing: 'Name the team.',
  },
  {
    name: 'code',
    label: 'Code',
    hint: 'Two to four capitals or digits, such as ALP.',
    maxLength: 4,
    isCode: true,
    missing: 'Give the team a code.',
    format: {
      pattern: /^[A-Z0-9]{2,4}$/,
      message: 'Use two to four capitals or digits, such as ALP.',
    },
  },
  {
    name: 'country',
    label: 'Country',
    hint: 'Three letters, such as SUI.',
    maxLength: 3,
    isCode: true,
    missing: 'Type the country code.',
    format: {
      pattern: /^[A-Z]{3}$/,
      message: 'Use three letters, such as SUI.',
    },
  },
];

function toBody(values: FormValues) {
  return {
    name: values.name?.trim() ?? '',
    code: values.code?.trim() ?? '',
    country: values.country?.trim() ?? '',
  };
}

/** The form of one team, or of a new one. */
export function TeamPage() {
  const listed = useRouteLoaderData<Listed<TeamListItem>>(teams.path);
  const key = useParams()[teams.param];
  const { search } = useLocation();
  const record = key === undefined ? undefined : listed?.records.get(key);
  if (key !== undefined && record === undefined) {
    return <NotFoundPage />;
  }
  const saved: FormValues = {
    name: record?.name ?? '',
    code: record?.code ?? '',
    country: record?.country ?? '',
  };
  const title = record?.name ?? `New ${teams.one}`;
  return (
    <FormArea>
      <title>{`${title} · Administration`}</title>
      <FormHeader listTitle={teams.title} listTo={`/${teams.path}${search}`} title={title} />
      <RecordForm
        // Starts again from the saved values after each save.
        key={JSON.stringify(saved)}
        title="Details"
        description="Fans see the name, and the code beside riders in tables."
        fields={fields}
        saved={saved}
        isNew={record === undefined}
        toBody={toBody}
        method="PUT"
        readOnlyReason={whyLocked(teams, record)}
      />
    </FormArea>
  );
}
