import { useState } from "react";
import { useFetcher, type SubmitTarget } from "react-router";
import type { ResultsOutput } from "~shared/apiTypes";
import type { ApiProblem, ApiResult } from "~/adminApi";

/** Builds the request for a version of the results. */
export type SaveBody = (version: number) => SubmitTarget;

export type SectionSave = {
  readonly isSaving: boolean;
  /** What went wrong with the last save, until it is answered. */
  readonly problem: ApiProblem | null;
  readonly submit: (body: SaveBody) => void;
  /** After a conflict: saves what was typed over what someone else saved (INT-4). */
  readonly overwrite: () => void;
  /** After a conflict: shows what someone else saved, and drops what was typed. */
  readonly loadSaved: () => void;
};

type SectionSaveOptions = {
  readonly results: ResultsOutput;
  readonly hasChanges: boolean;
  /** Fills the form with saved results: after a save, or when someone else saved. */
  readonly onLoad: (results: ResultsOutput) => void;
  readonly onProblem: (problem: ApiProblem) => void;
};

/**
 * Saves one section of a stage's results through the route's action. Each save sends the
 * version the form was filled from, so a save by someone else in between is noticed.
 */
export function useSectionSave({
  results,
  hasChanges,
  onLoad,
  onProblem,
}: SectionSaveOptions): SectionSave {
  const fetcher = useFetcher<ApiResult<ResultsOutput>>();
  const [baseVersion, setBaseVersion] = useState(results.version);
  const [handled, setHandled] = useState(fetcher.data);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [lastBody, setLastBody] = useState<SaveBody | null>(null);
  const isSaving = fetcher.state !== "idle";

  // React to an answer once, while rendering, as React suggests for values that arrive.
  if (!isSaving && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === true) {
      setBaseVersion(fetcher.data.data.version);
      setProblem(null);
      onLoad(fetcher.data.data);
    } else if (fetcher.data !== undefined) {
      setProblem(fetcher.data.problem);
      onProblem(fetcher.data.problem);
    }
  } else if (
    !isSaving &&
    !hasChanges &&
    problem === null &&
    results.version !== baseVersion
  ) {
    // Someone else saved, and nothing typed here would be lost.
    setBaseVersion(results.version);
    onLoad(results);
  }

  function send(body: SaveBody, version: number) {
    setLastBody(() => body);
    void fetcher.submit(body(version), {
      method: "PUT",
      encType: "application/json",
    });
  }

  return {
    isSaving,
    problem,
    submit: (body) => {
      send(body, baseVersion);
    },
    overwrite: () => {
      setBaseVersion(results.version);
      setProblem(null);
      if (lastBody !== null) {
        send(lastBody, results.version);
      }
    },
    loadSaved: () => {
      setBaseVersion(results.version);
      setProblem(null);
      onLoad(results);
    },
  };
}
