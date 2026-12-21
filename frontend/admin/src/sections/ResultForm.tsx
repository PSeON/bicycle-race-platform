import "./ResultForm.scss";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { ResultsOutput } from "~shared/apiTypes";
import { Button } from "~/atoms/Button";
import { Notice } from "~/atoms/Notice";
import { Dialog } from "~/components/Dialog";
import { LeaveGuard } from "~/components/LeaveGuard";
import { SaveBar } from "~/components/SaveBar";
import type { SaveBody, SectionSave } from "~/resultSaving";

type ResultFormProps = {
  readonly results: ResultsOutput;
  readonly save: SectionSave;
  readonly hasChanges: boolean;
  /** Why nothing can be changed here, or null if it can. */
  readonly readOnlyReason: string | null;
  /** The request to send, or null if the form must show what to fix first. */
  readonly prepare: () => SaveBody | null;
  readonly onDiscard: () => void;
  /** Says what blocks saving, after a save was tried. */
  readonly blocker: ReactNode;
  /** Messages of the server that belong to no field. */
  readonly otherProblems: readonly string[];
  readonly children: ReactNode;
};

/**
 * One section of a stage's results that saves as a whole: its fields, what went wrong, the save
 * bar, and the questions before a correction or before leaving unsaved changes.
 */
export function ResultForm({
  results,
  save,
  hasChanges,
  readOnlyReason,
  prepare,
  onDiscard,
  blocker,
  otherProblems,
  children,
}: ResultFormProps) {
  const form = useRef<HTMLDivElement>(null);
  const [correction, setCorrection] = useState<SaveBody | null>(null);
  const [, setAttempts] = useState(0);
  const isOfficial =
    results.status === "official" || results.status === "official, corrected";

  function handleSave() {
    const body = prepare();
    if (body === null) {
      // Shows the problems that preparing found, before looking for the first one.
      flushSync(() => {
        setAttempts((count) => count + 1);
      });
      // After a failed save, the focus goes to the first thing to fix.
      form.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-blocker]')
        ?.focus();
      return;
    }
    if (isOfficial) {
      setCorrection(() => body);
    } else {
      save.submit(body);
    }
  }

  // Ctrl+S, or Cmd+S on a Mac, saves from anywhere in the form.
  const saveRef = useRef(handleSave);
  useEffect(() => {
    saveRef.current = handleSave;
  });
  useEffect(() => {
    if (readOnlyReason !== null) {
      return;
    }
    function handleKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
    };
  }, [readOnlyReason]);

  const { problem } = save;
  return (
    <div className="ResultForm" ref={form}>
      {readOnlyReason !== null && <Notice>{readOnlyReason}</Notice>}
      {problem?.kind === "conflict" && (
        <Notice
          kind="warning"
          title="Someone else saved these results while you were working"
          actions={
            <>
              <Button isSmall onClick={save.loadSaved}>
                Load the saved results
              </Button>
              <Button isSmall onClick={save.overwrite}>
                Save mine over them
              </Button>
            </>
          }
        >
          Nothing was overwritten, and your entries are still here. Loading the
          saved results discards your entries.
        </Notice>
      )}
      {problem !== null &&
        problem.kind !== "conflict" &&
        problem.kind !== "invalid" && (
          <Notice kind="error" title="The results were not saved">
            {problem.message}
          </Notice>
        )}
      {(problem?.kind === "invalid" || otherProblems.length > 0) && (
        <Notice kind="error" title="The results were not saved">
          Some entries need attention. The messages are next to them.
          {otherProblems.map((message) => (
            <span key={message} className="ResultForm-problem">
              {message}
            </span>
          ))}
        </Notice>
      )}
      {blocker}
      {children}
      {readOnlyReason === null && (
        <SaveBar
          hasChanges={hasChanges}
          isSaving={save.isSaving}
          savedAt={results.lastChangedAt}
          onSave={handleSave}
          onDiscard={onDiscard}
        />
      )}
      <LeaveGuard hasChanges={hasChanges} />
      <Dialog
        isOpen={correction !== null}
        title="Correct official results?"
        onCancel={() => {
          setCorrection(null);
        }}
        actions={
          <>
            <Button
              onClick={() => {
                setCorrection(null);
              }}
            >
              Cancel
            </Button>
            <Button
              look="primary"
              onClick={() => {
                if (correction !== null) {
                  save.submit(correction);
                }
                setCorrection(null);
              }}
            >
              Save the correction
            </Button>
          </>
        }
      >
        <p>
          These results are official. Saving marks them as corrected: fans see
          “Official, corrected” with the time of this change, and the standings
          of this stage and the later ones are worked out again.
        </p>
      </Dialog>
    </div>
  );
}
