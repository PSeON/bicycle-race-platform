import { useLocation, useParams, useRouteLoaderData } from 'react-router';
import type { SeriesListItem } from '~shared/apiTypes';
import { FormArea } from '~/components/FormArea';
import { FormHeader } from '~/components/FormHeader';
import { series, type Listed } from '~/entityKinds';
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
    missing: 'Name the series.',
  },
  {
    name: 'description',
    label: 'Description',
    hint: 'One or two sentences for the fan page.',
    maxLength: 500,
    isOptional: true,
    isWide: true,
  },
];

function toBody(values: FormValues) {
  return {
    name: values.name?.trim() ?? '',
    description: values.description?.trim() === '' ? null : (values.description?.trim() ?? null),
  };
}

/** The form of one series, or of a new one. */
export function SeriesPage() {
  const listed = useRouteLoaderData<Listed<SeriesListItem>>(series.path);
  const key = useParams()[series.param];
  const { search } = useLocation();
  const record = key === undefined ? undefined : listed?.records.get(key);
  if (key !== undefined && record === undefined) {
    return <NotFoundPage />;
  }
  const saved: FormValues = {
    name: record?.name ?? '',
    description: record?.description ?? '',
  };
  const title = record?.name ?? `New ${series.one}`;
  return (
    <FormArea>
      <title>{`${title} · Administration`}</title>
      <FormHeader listTitle={series.title} listTo={`/${series.path}${search}`} title={title} />
      <RecordForm
        // Starts again from the saved values after each save.
        key={JSON.stringify(saved)}
        title="Details"
        description="Races join a series from their own details."
        fields={fields}
        saved={saved}
        isNew={record === undefined}
        toBody={toBody}
        method="PATCH"
        readOnlyReason={whyLocked(series, record)}
      />
    </FormArea>
  );
}
