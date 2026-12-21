import { useReducer, useState } from "react";
import { useOutletContext } from "react-router";
import { Notice } from "~/atoms/Notice";
import { FormSection } from "~/components/FormSection";
import { WithdrawalEntry } from "~/components/WithdrawalEntry";
import type { StageResultsContext } from "~/resultRoutes";
import { useSectionSave } from "~/resultSaving";
import { ResultForm } from "~/sections/ResultForm";
import {
  describeWithdrawals,
  draftFromWithdrawals,
  placeWithdrawalErrors,
  withdrawalsReducer,
  withdrawalsToSave,
  type WithdrawalsAction,
} from "~/withdrawalsEntry";

/** Riders who did not start or abandoned, recorded while the stage is still going on. */
export function WithdrawalsPage() {
  const { results, riders, readOnlyReason } =
    useOutletContext<StageResultsContext>();
  const [draft, dispatch] = useReducer(
    withdrawalsReducer,
    results,
    draftFromWithdrawals,
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [rowIds, setRowIds] = useState<readonly number[]>([]);
  const [otherProblems, setOtherProblems] = useState<readonly string[]>([]);
  const described = describeWithdrawals(draft, riders);
  // Once the finish is saved, it holds every outcome, and is changed there.
  const reason =
    readOnlyReason ??
    (results.isFinishRecorded
      ? "The finish is recorded, so riders who left the race are changed on the Finish tab."
      : null);

  const save = useSectionSave({
    results,
    hasChanges,
    onLoad: (saved) => {
      dispatch({ type: "reset", draft: draftFromWithdrawals(saved) });
      setHasChanges(false);
      setOtherProblems([]);
    },
    onProblem: (problem) => {
      const { placed, unplaced } = placeWithdrawalErrors(
        problem.fields,
        rowIds,
      );
      dispatch({ type: "showServerErrors", errors: placed });
      setOtherProblems(unplaced);
    },
  });

  function change(action: WithdrawalsAction) {
    setHasChanges(true);
    dispatch(action);
  }

  return (
    <ResultForm
      results={results}
      save={save}
      hasChanges={hasChanges}
      readOnlyReason={reason}
      otherProblems={otherProblems}
      blocker={null}
      prepare={() => {
        const toSave = withdrawalsToSave(described);
        if (toSave === null) {
          return null;
        }
        setRowIds(toSave.rowIds);
        return (version) => ({ version, outcomes: toSave.outcomes });
      }}
      onDiscard={save.loadSaved}
    >
      {reason === null && (
        <Notice>
          Fans see these riders as out of the race at once. When the finish is
          saved, it includes them.
        </Notice>
      )}
      <FormSection
        title="Out of the race"
        description="Riders who did not start this stage or abandoned during it."
        isFlush
      >
        <WithdrawalEntry
          rows={described.rows}
          dispatch={change}
          isReadOnly={reason !== null}
        />
      </FormSection>
    </ResultForm>
  );
}
