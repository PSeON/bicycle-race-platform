import { useReducer, useState } from "react";
import { useOutletContext } from "react-router";
import { FormSection } from "~/components/FormSection";
import { PenaltyEntry } from "~/components/PenaltyEntry";
import {
  describePenalties,
  draftFromPenalties,
  penaltiesReducer,
  penaltiesToSave,
  placePenaltyErrors,
  type PenaltiesAction,
} from "~/penaltiesEntry";
import type { StageResultsContext } from "~/resultRoutes";
import { useSectionSave } from "~/resultSaving";
import { ResultForm } from "~/sections/ResultForm";

/** Penalties given at this stage: time, points or mountains points, each with its reason. */
export function PenaltiesPage() {
  const { results, riders, readOnlyReason } =
    useOutletContext<StageResultsContext>();
  const [draft, dispatch] = useReducer(
    penaltiesReducer,
    results.penalties,
    draftFromPenalties,
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [rowIds, setRowIds] = useState<readonly number[]>([]);
  const [otherProblems, setOtherProblems] = useState<readonly string[]>([]);
  const described = describePenalties(draft, riders);

  const save = useSectionSave({
    results,
    hasChanges,
    onLoad: (saved) => {
      dispatch({ type: "reset", draft: draftFromPenalties(saved.penalties) });
      setHasChanges(false);
      setOtherProblems([]);
    },
    onProblem: (problem) => {
      const { placed, unplaced } = placePenaltyErrors(problem.fields, rowIds);
      dispatch({ type: "showServerErrors", errors: placed });
      setOtherProblems(unplaced);
    },
  });

  function change(action: PenaltiesAction) {
    setHasChanges(true);
    dispatch(action);
  }

  return (
    <ResultForm
      results={results}
      save={save}
      hasChanges={hasChanges}
      readOnlyReason={readOnlyReason}
      otherProblems={otherProblems}
      blocker={null}
      prepare={() => {
        const toSave = penaltiesToSave(described);
        if (toSave === null) {
          return null;
        }
        setRowIds(toSave.rowIds);
        return (version) => ({ version, penalties: toSave.penalties });
      }}
      onDiscard={save.loadSaved}
    >
      <FormSection
        title="Penalties"
        description="Time is added to the stage result. Points come off the points or mountains classification."
        isFlush
      >
        <PenaltyEntry
          rows={described.rows}
          dispatch={change}
          isReadOnly={readOnlyReason !== null}
        />
      </FormSection>
    </ResultForm>
  );
}
