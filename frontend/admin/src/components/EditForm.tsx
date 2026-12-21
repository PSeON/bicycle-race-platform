import "./EditForm.scss";
import type { ReactNode } from "react";
import type { ApiProblem } from "~/adminApi";
import { Notice } from "~/atoms/Notice";
import { LeaveGuard } from "~/components/LeaveGuard";
import { SaveBar } from "~/components/SaveBar";
import { useSaveShortcut } from "~/saveShortcut";

type EditFormProps = {
  readonly problem: ApiProblem | null;
  /** Messages of the server that belong to no field on the form. */
  readonly otherMessages?: readonly string[];
  readonly hasChanges: boolean;
  readonly isSaving: boolean;
  readonly isNew?: boolean;
  /** Why nothing can be changed here, or null if it can. */
  readonly readOnlyReason: string | null;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
  readonly children: ReactNode;
};

/** A form of an item that saves as a whole, with what went wrong and the save bar. */
export function EditForm({
  problem,
  otherMessages = [],
  hasChanges,
  isSaving,
  isNew = false,
  readOnlyReason,
  onSave,
  onDiscard,
  children,
}: EditFormProps) {
  useSaveShortcut(onSave, readOnlyReason === null);
  return (
    <div className="EditForm">
      {readOnlyReason !== null && <Notice>{readOnlyReason}</Notice>}
      {problem !== null && (
        <Notice kind="error" title={isNew ? "Not created" : "Not saved"}>
          {problem.kind === "invalid"
            ? "Some fields need attention. The messages are next to them."
            : problem.message}
          {otherMessages.map((message) => (
            <span key={message} className="EditForm-message">
              {message}
            </span>
          ))}
        </Notice>
      )}
      {children}
      {readOnlyReason === null && (
        <SaveBar
          hasChanges={hasChanges}
          isSaving={isSaving}
          savedAt={null}
          isNew={isNew}
          onSave={onSave}
          onDiscard={onDiscard}
        />
      )}
      {/* A new item opens at its own address once it is created. */}
      <LeaveGuard hasChanges={hasChanges && !isSaving} />
    </div>
  );
}
