import './RaceAccess.scss';
import { useState } from 'react';
import { useFetcher } from 'react-router';
import type { AccountOutput, RaceOutput } from '~shared/apiTypes';
import type { ApiResult } from '~/adminApi';
import { Button } from '~/atoms/Button';
import { Checkbox } from '~/atoms/Checkbox';
import { Field } from '~/atoms/Field';
import { Select } from '~/atoms/Select';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { FormSection } from '~/components/FormSection';
import { listCommissaireChoices } from '~/raceAccess';

type RaceAccessProps = {
  readonly race: RaceOutput;
  /** The accounts the user may choose from. */
  readonly accounts: readonly AccountOutput[];
  /** Only the administrator hands a race over to another organiser. */
  readonly canChangeOwner: boolean;
};

/** Who runs a race, and who records its results. */
export function RaceAccess({ race, accounts, canChangeOwner }: RaceAccessProps) {
  const fetcher = useFetcher<ApiResult<RaceOutput>>();
  const [asked, setAsked] = useState<'owner' | 'commissaires' | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [handled, setHandled] = useState(fetcher.data);
  const isBusy = fetcher.state !== 'idle';
  if (!isBusy && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === true) {
      setAsked(null);
    }
  }
  const problem = !isBusy && fetcher.data?.ok === false ? fetcher.data.problem : null;
  const organisers = accounts.filter(one => one.role === 'organiser' && one.isActive);
  const choices = listCommissaireChoices(race.commissaires, accounts);
  const [ownerId] = chosen;

  function send(intent: string, body: Record<string, number | number[]>) {
    void fetcher.submit(
      { intent, body },
      {
        method: 'POST',
        encType: 'application/json',
        action: `/races/${encodeURIComponent(race.slug)}`,
      },
    );
  }

  return (
    <FormSection
      title="People"
      description="Besides the administrator, only these people can open the race here."
    >
      <dl className="RaceAccess-list">
        <div className="RaceAccess-row">
          <dt className="RaceAccess-label">Owner</dt>
          <dd className="RaceAccess-names">{race.owner?.name ?? 'No owner'}</dd>
          {canChangeOwner && (
            <dd>
              <Button
                isSmall
                onClick={() => {
                  setChosen(new Set());
                  setAsked('owner');
                }}
              >
                Change owner…
              </Button>
            </dd>
          )}
        </div>
        <div className="RaceAccess-row">
          <dt className="RaceAccess-label">Commissaires</dt>
          <dd className="RaceAccess-names">
            {race.commissaires.length > 0
              ? race.commissaires.map(one => one.name).join(', ')
              : 'None yet, so nobody can record the results.'}
          </dd>
          <dd>
            <Button
              isSmall
              onClick={() => {
                setChosen(new Set(race.commissaires.map(one => one.id)));
                setAsked('commissaires');
              }}
            >
              Choose commissaires…
            </Button>
          </dd>
        </div>
      </dl>
      <ConfirmDialog
        isOpen={asked === 'owner'}
        title="Change the owner?"
        confirmLabel="Change owner"
        isBusy={isBusy || ownerId === undefined}
        problem={problem}
        onConfirm={() => {
          if (ownerId !== undefined) {
            send('setOwner', { userId: ownerId });
          }
        }}
        onCancel={() => {
          setAsked(null);
        }}
      >
        <p>The new owner runs the race from now on. The previous one no longer sees it here.</p>
        <Field label="New owner">
          {control => (
            <Select
              id={control.id}
              value={ownerId ?? ''}
              onChange={event => {
                setChosen(new Set([Number(event.target.value)]));
              }}
            >
              <option value="" disabled>
                Choose an organiser
              </option>
              {organisers
                .filter(one => one.id !== race.owner?.id)
                .map(one => (
                  <option key={one.id} value={one.id}>
                    {one.name}
                  </option>
                ))}
            </Select>
          )}
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        isOpen={asked === 'commissaires'}
        title="Who records the results?"
        confirmLabel="Save"
        isBusy={isBusy}
        problem={problem}
        onConfirm={() => {
          send('setCommissaires', { userIds: [...chosen] });
        }}
        onCancel={() => {
          setAsked(null);
        }}
      >
        {choices.length === 0 ? (
          <p>There are no commissaires yet. Add one under Users first.</p>
        ) : (
          <ul className="RaceAccess-choices">
            {choices.map(one => (
              <li key={one.id}>
                <label className="RaceAccess-choice">
                  <Checkbox
                    checked={chosen.has(one.id)}
                    onChange={() => {
                      const next = new Set(chosen);
                      if (!next.delete(one.id)) {
                        next.add(one.id);
                      }
                      setChosen(next);
                    }}
                  />
                  <span>{one.name}</span>
                  <span className="RaceAccess-note">{one.note}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </ConfirmDialog>
    </FormSection>
  );
}
