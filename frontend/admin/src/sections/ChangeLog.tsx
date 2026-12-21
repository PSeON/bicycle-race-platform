import "./ChangeLog.scss";
import { useState } from "react";
import { useFetcher } from "react-router";
import type { ChangesOutput } from "~shared/apiTypes";
import { Button } from "~/atoms/Button";
import { ChangeLogEntry } from "~/components/ChangeLogEntry";
import { EmptyState } from "~/components/EmptyState";

type ChangeLogProps = {
  /** The newest entries, from the page's loader. */
  readonly first: ChangesOutput;
  /** The address of the page, whose loader also gives older entries. */
  readonly path: string;
  /** The log of everything names the race of each entry. */
  readonly showsRace: boolean;
};

/** Who changed what and when, newest first, with older entries loaded on request (flow 7). */
export function ChangeLog({ first, path, showsRace }: ChangeLogProps) {
  const older = useFetcher<ChangesOutput>();
  const [pages, setPages] = useState<readonly ChangesOutput[]>([]);
  const [seen, setSeen] = useState(older.data);
  if (older.data !== seen) {
    setSeen(older.data);
    if (older.data !== undefined) {
      setPages([...pages, older.data]);
    }
  }
  const all = [first, ...pages];
  const changes = all.flatMap((page) => page.changes);
  const nextBefore = all.at(-1)?.nextBefore ?? null;

  if (changes.length === 0) {
    return (
      <EmptyState icon="log" title="No changes yet">
        Every change to setup, progress and results appears here, with who made
        it.
      </EmptyState>
    );
  }
  return (
    <div className="ChangeLog">
      <ol className="ChangeLog-list">
        {changes.map((change) => (
          <ChangeLogEntry
            key={change.id}
            change={change}
            showsRace={showsRace}
          />
        ))}
      </ol>
      {nextBefore !== null && (
        <div className="ChangeLog-more">
          <Button
            disabled={older.state !== "idle"}
            onClick={() => {
              void older.load(
                `${path}?${new URLSearchParams({ before: String(nextBefore) }).toString()}`,
              );
            }}
          >
            {older.state === "idle" ? "Show older changes" : "Loading…"}
          </Button>
        </div>
      )}
    </div>
  );
}
