import { useFetcher, type SubmitTarget } from 'react-router';
import type { ApiResult } from '~/adminApi';
import { Field } from '~/atoms/Field';
import { Select } from '~/atoms/Select';
import { TextField } from '~/atoms/TextField';
import { FormGrid } from '~/components/FormGrid';
import { FormGridWide } from '~/components/FormGridWide';
import { FormSection } from '~/components/FormSection';
import { findMissing, otherMessages, useEditForm, type FormValues } from '~/editForm';
import { EditForm } from '~/components/EditForm';

export type RecordField = {
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly type?: 'text' | 'date' | 'password';
  /** A choice from a list instead of a box to type in. */
  readonly options?: readonly { readonly value: string; readonly label: string }[];
  /** Shown, but fixed once the item exists. */
  readonly isFixed?: boolean;
  readonly isOptional?: boolean;
  readonly isWide?: boolean;
  readonly maxLength?: number;
  /** Codes such as SUI are typed in capitals. */
  readonly isCode?: boolean;
  /** Said when the field is left empty. Optional fields have none. */
  readonly missing?: string;
  /** What a filled field must look like, and what to say if it does not. */
  readonly format?: { readonly pattern: RegExp; readonly message: string };
};

type RecordFormProps = {
  readonly title: string;
  readonly description: string;
  readonly fields: readonly RecordField[];
  readonly saved: FormValues;
  readonly isNew: boolean;
  readonly toBody: (values: FormValues) => SubmitTarget;
  /** PUT replaces a whole team or rider. PATCH changes the given details of a series. */
  readonly method: 'PUT' | 'PATCH';
  /** Why nothing can be changed here, or null if it can. */
  readonly readOnlyReason?: string | null;
};

/** A form of a few plain fields, for a team, a rider, a series or a user. */
export function RecordForm({
  title,
  description,
  fields,
  saved,
  isNew,
  toBody,
  method,
  readOnlyReason = null,
}: RecordFormProps) {
  const fetcher = useFetcher<ApiResult<unknown>>();
  const isSaving = fetcher.state !== 'idle';
  const problem = !isSaving && fetcher.data?.ok === false ? fetcher.data.problem : null;
  const form = useEditForm(saved, problem);

  function save() {
    const required = Object.fromEntries(
      fields.flatMap(field => (field.missing === undefined ? [] : [[field.name, field.missing]])),
    );
    const wrong = Object.fromEntries(
      fields.flatMap(field => {
        const value = (form.values[field.name] ?? '').trim();
        return field.format === undefined || value === '' || field.format.pattern.test(value)
          ? []
          : [[field.name, field.format.message]];
      }),
    );
    if (!form.check({ ...wrong, ...findMissing(form.values, required) })) {
      return;
    }
    void fetcher.submit(toBody(form.values), {
      method: isNew ? 'POST' : method,
      encType: 'application/json',
    });
  }

  return (
    <EditForm
      problem={problem}
      otherMessages={otherMessages(
        problem,
        fields.map(field => field.name),
      )}
      hasChanges={form.hasChanges}
      isSaving={isSaving}
      isNew={isNew}
      readOnlyReason={readOnlyReason}
      onSave={save}
      onDiscard={form.discard}
    >
      <FormSection title={title} description={description}>
        <FormGrid>
          {fields.map(spec => {
            const isReadOnly = readOnlyReason !== null || spec.isFixed === true;
            const field = (
              <Field
                key={spec.name}
                label={spec.label}
                hint={spec.hint}
                error={form.errorFor(spec.name)}
                isOptional={spec.isOptional ?? false}
              >
                {control =>
                  spec.options !== undefined ? (
                    <Select
                      id={control.id}
                      aria-describedby={control['aria-describedby']}
                      disabled={isReadOnly}
                      value={form.values[spec.name] ?? ''}
                      onChange={event => {
                        form.change(spec.name, event.target.value);
                      }}
                    >
                      {spec.options.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <TextField
                      {...control}
                      type={spec.type ?? 'text'}
                      readOnly={isReadOnly}
                      autoComplete={spec.type === 'password' ? 'new-password' : 'off'}
                      maxLength={spec.maxLength}
                      value={form.values[spec.name] ?? ''}
                      onChange={event => {
                        const { value } = event.target;
                        form.change(spec.name, spec.isCode === true ? value.toUpperCase() : value);
                      }}
                    />
                  )
                }
              </Field>
            );
            return spec.isWide === true ? (
              <FormGridWide key={spec.name}>{field}</FormGridWide>
            ) : (
              field
            );
          })}
        </FormGrid>
      </FormSection>
    </EditForm>
  );
}
