import { useReducer, useState } from "react";
import { useOutletContext } from "react-router";
import { FinishEntry } from "~/components/FinishEntry";
import { FormSection } from "~/components/FormSection";
import { LeavingRiders } from "~/components/LeavingRiders";
import {
  describeFinish,
  draftFromResults,
  finishReducer,
  finishToSave,
  placeServerErrors,
  type FinishAction,
  type OutcomeSource,
} from "~/finishEntry";
import type { StageResultsContext } from "~/resultRoutes";
import { useSectionSave } from "~/resultSaving";
import { ResultForm } from "~/sections/ResultForm";

/** The finish of a stage: the order and times, and how every other rider left the race. */
export function FinishPage() {
  const { stage, results, riders, readOnlyReason } =
    useOutletContext<StageResultsContext>();
  const [draft, dispatch] = useReducer(
    finishReducer,
    results,
    draftFromResults,
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [hasTriedSaving, setHasTriedSaving] = useState(false);
  const [sources, setSources] = useState<readonly OutcomeSource[]>([]);
  const [otherProblems, setOtherProblems] = useState<readonly string[]>([]);
  const allowHundredths = stage.type === "individual time trial";
  const summary = describeFinish(draft, riders, {
    allowHundredths,
    showMissing: hasTriedSaving,
  });
  const isReadOnly = readOnlyReason !== null;

  const save = useSectionSave({
    results,
    hasChanges,
    onLoad: (saved) => {
      dispatch({ type: "reset", draft: draftFromResults(saved) });
      setHasChanges(false);
      setHasTriedSaving(false);
      setOtherProblems([]);
    },
    onProblem: (problem) => {
      const { placed, unplaced } = placeServerErrors(problem.fields, sources);
      dispatch({ type: "showServerErrors", errors: placed });
      setOtherProblems(unplaced);
    },
  });

  function change(action: FinishAction) {
    setHasChanges(true);
    dispatch(action);
  }

  const missing = summary.withoutOutcome.length;
  return (
    <ResultForm
      results={results}
      save={save}
      hasChanges={hasChanges}
      readOnlyReason={readOnlyReason}
      otherProblems={otherProblems}
      blocker={null}
      prepare={() => {
        setHasTriedSaving(true);
        const checked = describeFinish(draft, riders, {
          allowHundredths,
          showMissing: true,
        });
        const toSave = finishToSave(checked, allowHundredths);
        if (toSave === null) {
          return null;
        }
        setSources(toSave.sources);
        return (version) => ({ version, outcomes: toSave.outcomes });
      }}
      onDiscard={() => {
        save.loadSaved();
      }}
    >
      <FormSection
        title="Finish order"
        description={
          allowHundredths
            ? "Type start numbers in the order of the times. Hundredths decide equal seconds."
            : "Type start numbers in the order riders crossed the line, and each rider's time."
        }
        isFlush
      >
        <FinishEntry
          summary={summary}
          allowHundredths={allowHundredths}
          dispatch={change}
          isReadOnly={isReadOnly}
        />
      </FormSection>
      {summary.others.length > 0 && (
        <FormSection
          title="Riders without a finish"
          description={
            missing === 0
              ? "Every rider who did not finish has an outcome."
              : "Every rider in the race needs an outcome before the finish can be saved."
          }
          isFlush
        >
          <LeavingRiders
            others={summary.others}
            dispatch={change}
            isReadOnly={isReadOnly}
          />
        </FormSection>
      )}
    </ResultForm>
  );
}
