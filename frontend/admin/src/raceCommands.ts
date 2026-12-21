import { useState } from "react";
import { useFetcher } from "react-router";
import type { RaceOutput } from "~shared/apiTypes";
import type { ApiProblem, ApiResult } from "~/adminApi";
import type { Command } from "~/setupRoutes";

export type RaceCommands = {
  /** The command waiting for its confirmation, if any. */
  readonly asked: Command | null;
  readonly ask: (command: Command) => void;
  readonly cancel: () => void;
  readonly confirm: () => void;
  readonly isBusy: boolean;
  /** Why the asked command failed. */
  readonly problem: ApiProblem | null;
};

/** Publishing, starting, finishing and cancelling, each asked first in a dialog (UI-12). */
export function useRaceCommands(slug: string): RaceCommands {
  const fetcher = useFetcher<ApiResult<RaceOutput>>();
  const [asked, setAsked] = useState<Command | null>(null);
  const [handled, setHandled] = useState(fetcher.data);
  const [failure, setFailure] = useState<{
    readonly command: Command | null;
    readonly problem: ApiProblem;
  } | null>(null);
  const isBusy = fetcher.state !== "idle";
  if (!isBusy && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === true) {
      setAsked(null);
      setFailure(null);
    } else if (fetcher.data !== undefined) {
      setFailure({ command: asked, problem: fetcher.data.problem });
    }
  }
  return {
    asked,
    ask: setAsked,
    cancel: () => {
      setAsked(null);
    },
    confirm: () => {
      if (asked !== null) {
        const { intent, stage } = asked;
        void fetcher.submit(
          { intent, ...(stage !== undefined && { stage }) },
          {
            method: "POST",
            encType: "application/json",
            action: `/races/${encodeURIComponent(slug)}`,
          },
        );
      }
    },
    isBusy,
    problem: failure?.command === asked ? failure.problem : null,
  };
}
