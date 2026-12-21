import './SignInForm.scss';
import { useFetcher } from 'react-router';
import type { ApiProblem } from '~/adminApi';
import { Button } from '~/atoms/Button';
import { Field } from '~/atoms/Field';
import { Notice } from '~/atoms/Notice';
import { TextField } from '~/atoms/TextField';

type PasswordFormProps = {
  /** The page to open afterwards. */
  readonly next: string;
};

const fields = [
  { name: 'currentPassword', label: 'Current password', autoComplete: 'current-password' },
  {
    name: 'newPassword',
    label: 'New password',
    autoComplete: 'new-password',
    hint: 'At least 12 characters. A few unrelated words work well.',
    minLength: 12,
  },
  { name: 'repeatedPassword', label: 'New password again', autoComplete: 'new-password' },
];

/** Changes the user's own password. */
export function PasswordForm({ next }: PasswordFormProps) {
  const fetcher = useFetcher<ApiProblem>();
  const isSending = fetcher.state !== 'idle';
  const problem = isSending ? undefined : fetcher.data;
  return (
    <fetcher.Form className="SignInForm" method="post" action="/password">
      <input type="hidden" name="next" value={next} />
      {problem !== undefined && problem.kind !== 'invalid' && (
        <Notice kind="error">{problem.message}</Notice>
      )}
      {fields.map(({ name, label, hint, ...input }) => (
        <Field key={name} label={label} hint={hint} error={problem?.fields[name]}>
          {control => <TextField {...control} {...input} name={name} type="password" required />}
        </Field>
      ))}
      <Button type="submit" look="primary" disabled={isSending}>
        {isSending ? 'Changing…' : 'Change password'}
      </Button>
    </fetcher.Form>
  );
}
