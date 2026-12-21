import { useReducer, useState } from "react";
import { useOutletContext, useParams } from "react-router";
import { EmptyState } from "~/components/EmptyState";
import { FormSection } from "~/components/FormSection";
import { PlacesEntry } from "~/components/PlacesEntry";
import {
  describePassages,
  draftFromPassages,
  passagesReducer,
  passagesToSave,
  placePassageErrors,
  type PassagesAction,
} from "~/passagesEntry";
import type { StageResultsContext } from "~/resultRoutes";
import { useSectionSave } from "~/resultSaving";
import { ResultForm } from "~/sections/ResultForm";
import type { ResultsOutput } from "~shared/apiTypes";

function savedOrder(
  results: ResultsOutput,
  locationId: number,
): readonly number[] {
  return (
    results.passages.find((passage) => passage.locationId === locationId)
      ?.startNumbers ?? []
  );
}

/** The riders who scored at one intermediate sprint or climb, in the order they passed. */
export function LocationPage() {
  const { stage, results, riders, readOnlyReason } =
    useOutletContext<StageResultsContext>();
  const locationId = Number(useParams().location);
  const location = stage.locations.find(
    (candidate) => candidate.id === locationId,
  );
  const [draft, dispatch] = useReducer(
    passagesReducer,
    savedOrder(results, locationId),
    draftFromPassages,
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [rowIds, setRowIds] = useState<readonly number[]>([]);
  const [otherProblems, setOtherProblems] = useState<readonly string[]>([]);
  const described = describePassages(draft, riders);

  const save = useSectionSave({
    results,
    hasChanges,
    onLoad: (saved) => {
      dispatch({
        type: "reset",
        draft: draftFromPassages(savedOrder(saved, locationId)),
      });
      setHasChanges(false);
      setOtherProblems([]);
    },
    onProblem: (problem) => {
      const { placed, unplaced } = placePassageErrors(problem.fields, rowIds);
      dispatch({ type: "showServerErrors", errors: placed });
      setOtherProblems(unplaced);
    },
  });

  if (location === undefined) {
    return (
      <EmptyState icon="flag" title="No such sprint or climb">
        This stage has no sprint or climb at this address.
      </EmptyState>
    );
  }

  function change(action: PassagesAction) {
    setHasChanges(true);
    dispatch(action);
  }

  const kind = location.kind === "sprint" ? "sprint" : "climb";
  const category =
    location.climbCategory === null
      ? ""
      : `, category ${location.climbCategory}`;
  return (
    <ResultForm
      results={results}
      save={save}
      hasChanges={hasChanges}
      readOnlyReason={readOnlyReason}
      otherProblems={otherProblems}
      blocker={null}
      prepare={() => {
        const toSave = passagesToSave(described);
        if (toSave === null) {
          return null;
        }
        setRowIds(toSave.rowIds);
        return (version) => ({ version, startNumbers: toSave.startNumbers });
      }}
      onDiscard={save.loadSaved}
    >
      <FormSection
        title={`${location.name} at km ${String(location.km)}`}
        description={`Type the start numbers of the riders who scored at this ${kind}${category}, in the order they passed.`}
        isFlush
      >
        <PlacesEntry
          rows={described.rows}
          points={location.points}
          bonuses={location.bonuses}
          dispatch={change}
          isReadOnly={readOnlyReason !== null}
        />
      </FormSection>
    </ResultForm>
  );
}
