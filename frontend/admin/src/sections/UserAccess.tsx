import { useState } from 'react';
import { useFetcher } from 'react-router';
import type { AccountOutput } from '~shared/apiTypes';
import type { ApiResult } from '~/adminApi';
import { Button } from '~/atoms/Button';
import { ButtonRow } from '~/components/ButtonRow';
import { Field } from '~/atoms/Field';
import { TextField } from '~/atoms/TextField';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { FormSection } from '~/components/FormSection';

type UserAccessProps = { readonly account: AccountOutput };

type Question = 'resetPassword' | 'deactivate' | 'activate';

/** Whether a user can sign in: a new password, and switching the account off and on again. */
export function UserAccess({ account }: UserAccessProps) {
  const fetcher = useFetcher<ApiResult<AccountOutput>>();
  const [asked, setAsked] = useState<Question | null>(null);
  const [password, setPassword] = useState('');
  const [handled, setHandled] = useState(fetcher.data);
  const isBusy = fetcher.state !== 'idle';
  if (!isBusy && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === true) {
      setAsked(null);
    }
  }
  const problem = !isBusy && fetcher.data?.ok === false ? fetcher.data.problem : null;

  function ask(question: Question) {
    setPassword('');
    setAsked(question);
  }

  function send() {
    if (asked === null) {
      return;
    }
    const bodies = {
      resetPassword: { password },
      deactivate: { isActive: false },
      activate: { isActive: true },
    };
    void fetcher.submit(
      { intent: asked === 'resetPassword' ? asked : 'save', body: bodies[asked] },
      {
        method: 'PATCH',
        encType: 'application/json',
        action: `/users/${String(account.id)}`,
      },
    );
  }

  return (
    <FormSection
      title="Access"
      description={
        !account.isActive
          ? 'This user cannot sign in. The change log still names them.'
          : account.mustChangePassword
            ? 'This user can sign in, and must then choose their own password.'
            : 'This user can sign in.'
      }
    >
      <ButtonRow>
        {account.isActive ? (
          <>
            <Button
              onClick={() => {
                ask('resetPassword');
              }}
            >
              Reset password…
            </Button>
            <Button
              look="danger"
              onClick={() => {
                ask('deactivate');
              }}
            >
              Deactivate…
            </Button>
          </>
        ) : (
          <Button
            onClick={() => {
              ask('activate');
            }}
          >
            Reactivate…
          </Button>
        )}
      </ButtonRow>
      <ConfirmDialog
        isOpen={asked === 'resetPassword'}
        title={`Reset the password of ${account.name}?`}
        confirmLabel="Reset password"
        isBusy={isBusy || password.length < 12}
        problem={problem}
        onConfirm={send}
        onCancel={() => {
          setAsked(null);
        }}
      >
        <p>They are signed out everywhere, and must choose their own password after signing in.</p>
        <Field label="First password" hint="At least 12 characters. Give it to them yourself.">
          {control => (
            <TextField
              {...control}
              type="password"
              autoComplete="new-password"
              maxLength={200}
              value={password}
              onChange={event => {
                setPassword(event.target.value);
              }}
            />
          )}
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        isOpen={asked === 'deactivate'}
        title={`Deactivate ${account.name}?`}
        confirmLabel="Deactivate"
        isDanger
        isBusy={isBusy}
        problem={problem}
        onConfirm={send}
        onCancel={() => {
          setAsked(null);
        }}
      >
        <p>
          {account.role === 'organiser'
            ? 'They are signed out at once. Their races stay as they are. Give each one another owner in its details, so someone can run it.'
            : 'They are signed out at once, and can no longer record results. What they recorded stays.'}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        isOpen={asked === 'activate'}
        title={`Reactivate ${account.name}?`}
        confirmLabel="Reactivate"
        isBusy={isBusy}
        problem={problem}
        onConfirm={send}
        onCancel={() => {
          setAsked(null);
        }}
      >
        <p>They can sign in again with the same password, and work with the same races.</p>
      </ConfirmDialog>
    </FormSection>
  );
}
