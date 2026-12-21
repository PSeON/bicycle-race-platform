import { useFetcher } from "react-router";
import type { RaceOutput, SeriesListItem } from "~shared/apiTypes";
import type { ApiResult } from "~/adminApi";
import { Field } from "~/atoms/Field";
import { Select } from "~/atoms/Select";
import { TextField } from "~/atoms/TextField";
import { FormGrid } from "~/components/FormGrid";
import { FormGridWide } from "~/components/FormGridWide";
import { FormSection } from "~/components/FormSection";
import {
  findMissing,
  otherMessages,
  useEditForm,
  type FormValues,
} from "~/editForm";
import { formatNames } from "~/labels";
import { EditForm } from "~/components/EditForm";

type RaceDetailsFormProps = {
  /** Null for a new race. */
  readonly race: RaceOutput | null;
  readonly seriesChoices: readonly SeriesListItem[];
};

const fieldNames = [
  "name",
  "format",
  "startDate",
  "endDate",
  "seriesId",
  "youthBornOnOrAfter",
];

function savedValues(race: RaceOutput | null): FormValues {
  return {
    name: race?.name ?? "",
    format: race?.format ?? "stage race",
    startDate: race?.startDate ?? "",
    endDate: race?.endDate ?? "",
    seriesId:
      race?.series === null || race === null ? "" : String(race.series.id),
    youthBornOnOrAfter: race?.youthBornOnOrAfter ?? "",
  };
}

/** What the API takes: empty choices become null. */
function toBody(values: FormValues): Record<string, string | number | null> {
  return {
    name: values.name?.trim() ?? "",
    format: values.format ?? "stage race",
    startDate: values.startDate ?? "",
    endDate: values.endDate ?? "",
    seriesId:
      values.seriesId === "" || values.seriesId === undefined
        ? null
        : Number(values.seriesId),
    youthBornOnOrAfter:
      values.youthBornOnOrAfter === ""
        ? null
        : (values.youthBornOnOrAfter ?? null),
  };
}

/** The name, format, dates and series of a race. A new race is saved as a draft. */
export function RaceDetailsForm({ race, seriesChoices }: RaceDetailsFormProps) {
  const fetcher = useFetcher<ApiResult<RaceOutput>>();
  const isSaving = fetcher.state !== "idle";
  const problem =
    !isSaving && fetcher.data?.ok === false ? fetcher.data.problem : null;
  const saved = savedValues(race);
  const form = useEditForm(saved, problem);
  const { values } = form;

  function save() {
    if (
      !form.check(
        findMissing(values, {
          name: "Name the race.",
          startDate: "Choose the first day.",
          endDate: "Choose the last day.",
        }),
      )
    ) {
      return;
    }
    const body = toBody(values);
    if (race === null) {
      void fetcher.submit(body, {
        method: "POST",
        encType: "application/json",
      });
      return;
    }
    // Only what changed, so a change by someone else to another detail stays.
    const before = toBody(saved);
    const changes = Object.fromEntries(
      Object.entries(body).filter(([name, value]) => before[name] !== value),
    );
    void fetcher.submit(
      { intent: "save", body: changes },
      {
        method: "POST",
        encType: "application/json",
        action: `/races/${encodeURIComponent(race.slug)}`,
      },
    );
  }

  const text = (
    name: string,
    label: string,
    extra: { type?: string; hint?: string; isOptional?: boolean } = {},
  ) => (
    <Field
      label={label}
      hint={extra.hint}
      error={form.errorFor(name)}
      isOptional={extra.isOptional ?? false}
    >
      {(control) => (
        <TextField
          {...control}
          type={extra.type ?? "text"}
          autoComplete="off"
          value={values[name] ?? ""}
          onChange={(event) => {
            form.change(name, event.target.value);
          }}
        />
      )}
    </Field>
  );

  return (
    <EditForm
      problem={problem}
      otherMessages={otherMessages(problem, fieldNames)}
      hasChanges={form.hasChanges}
      isSaving={isSaving}
      isNew={race === null}
      readOnlyReason={null}
      onSave={save}
      onDiscard={form.discard}
    >
      <FormSection
        title="Details"
        description={
          race === null
            ? "The race is saved as a draft. Nobody else sees it until it is published."
            : "Fans see these on the race page."
        }
      >
        <FormGrid>
          <FormGridWide>
            {text("name", "Name", {
              ...(!race?.isPublished && {
                hint: "The address of the race follows its name until it is published.",
              }),
            })}
          </FormGridWide>
          <Field label="Format" error={form.errorFor("format")}>
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control["aria-describedby"]}
                value={values.format}
                onChange={(event) => {
                  form.change("format", event.target.value);
                }}
              >
                <option value="stage race">{formatNames["stage race"]}</option>
                <option value="classic">{formatNames.classic}</option>
              </Select>
            )}
          </Field>
          <Field label="Series" error={form.errorFor("seriesId")} isOptional>
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control["aria-describedby"]}
                value={values.seriesId}
                onChange={(event) => {
                  form.change("seriesId", event.target.value);
                }}
              >
                <option value="">No series</option>
                {seriesChoices.map((series) => (
                  <option key={series.id} value={series.id}>
                    {series.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {text("startDate", "First day", { type: "date" })}
          {text("endDate", "Last day", { type: "date" })}
          {text("youthBornOnOrAfter", "Youth riders born on or after", {
            type: "date",
            isOptional: true,
            hint: "Leave empty for a race without a youth classification.",
          })}
        </FormGrid>
      </FormSection>
    </EditForm>
  );
}
