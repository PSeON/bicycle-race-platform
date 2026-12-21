import { useState } from 'react';
import { useFetcher } from 'react-router';
import type { ResultsOutput } from '~shared/apiTypes';
import type { ApiResult } from '~/adminApi';
import { Button } from '~/atoms/Button';
import { ConfirmDialog } from '~/components/ConfirmDialog';

type SimulateButtonProps = {
  readonly stageNumber: number;
  /** The address of the stage's results. */
  readonly action: string;
};

/** Has a stage played out in two minutes, so a demo needs no typing. */
export function SimulateButton({ stageNumber, action }: SimulateButtonProps) {
  const fetcher = useFetcher<ApiResult<ResultsOutput>>();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        onClick={() => {
          setIsAsking(true);
        }}
      >
        Simulate stage…
      </Button>
      <ConfirmDialog
        isOpen={isAsking}
        title={`Simulate stage ${String(stageNumber)}?`}
        confirmLabel="Start simulation"
        isBusy={fetcher.state !== 'idle'}
        problem={fetcher.data?.ok === false ? fetcher.data.problem : null}
        onConfirm={() => {
          void fetcher.submit(
            { intent: 'simulate' },
            { method: 'POST', encType: 'application/json', action },
          );
        }}
        onCancel={() => {
          setIsAsking(false);
        }}
      >
        <p>
          The stage starts now and plays out in about two minutes. Its sprints, its climbs and its
          finish are recorded with invented results, which fans see at once. You then check and
          confirm them.
        </p>
      </ConfirmDialog>
    </>
  );
}
