import { useLocation, useParams, useRouteLoaderData } from 'react-router';
import type { RiderListItem } from '~shared/apiTypes';
import { FormArea } from '~/components/FormArea';
import { FormHeader } from '~/components/FormHeader';
import { riders, type Listed } from '~/entityKinds';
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
    missing: 'Name the rider.',
  },
  {
    name: 'nationality',
    label: 'Nationality',
    hint: 'Three letters, such as SUI.',
    maxLength: 3,
    isCode: true,
    missing: 'Type the nationality code.',
    format: {
      pattern: /^[A-Z]{3}$/,
      message: 'Use three letters, such as SUI.',
    },
  },
  {
    name: 'dateOfBirth',
    label: 'Date of birth',
    type: 'date',
    missing: 'Choose the date of birth.',
    hint: 'Decides who rides for the youth classification.',
  },
];

function toBody(values: FormValues) {
  return {
    name: values.name?.trim() ?? '',
    nationality: values.nationality?.trim() ?? '',
    dateOfBirth: values.dateOfBirth ?? '',
  };
}

/** The form of one rider, or of a new one. */
export function RiderPage() {
  const listed = useRouteLoaderData<Listed<RiderListItem>>(riders.path);
  const key = useParams()[riders.param];
  const { search } = useLocation();
  const record = key === undefined ? undefined : listed?.records.get(key);
  if (key !== undefined && record === undefined) {
    return <NotFoundPage />;
  }
  const saved: FormValues = {
    name: record?.name ?? '',
    nationality: record?.nationality ?? '',
    dateOfBirth: record?.dateOfBirth ?? '',
  };
  const title = record?.name ?? `New ${riders.one}`;
  return (
    <FormArea>
      <title>{`${title} · Administration`}</title>
      <FormHeader listTitle={riders.title} listTo={`/${riders.path}${search}`} title={title} />
      <RecordForm
        // Starts again from the saved values after each save.
        key={JSON.stringify(saved)}
        title="Details"
        description="Teams and start numbers are given on the start list of each race."
        fields={fields}
        saved={saved}
        isNew={record === undefined}
        toBody={toBody}
        method="PUT"
        readOnlyReason={whyLocked(riders, record)}
      />
    </FormArea>
  );
}
