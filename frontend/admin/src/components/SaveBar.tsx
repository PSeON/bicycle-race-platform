import "./SaveBar.scss";
import { classNames } from "~shared/classNames";
import { formatMoment } from "~shared/formatting/dates";
import { Button } from "~/atoms/Button";

type SaveBarProps = {
  readonly hasChanges: boolean;
  readonly isSaving: boolean;
  /** When the saved version was saved, by anyone. */
  readonly savedAt: string | null;
  /** Nothing is saved until the first save creates the item. */
  readonly isNew?: boolean;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
};

/** The bar at the bottom of a form, which stays in view: unsaved changes, Discard and Save. */
export function SaveBar({
  hasChanges,
  isSaving,
  savedAt,
  isNew = false,
  onSave,
  onDiscard,
}: SaveBarProps) {
  const state = isSaving
    ? "Saving…"
    : hasChanges
      ? "Unsaved changes"
      : savedAt === null
        ? isNew
          ? "Not created yet"
          : "No unsaved changes"
        : `Saved ${formatMoment(savedAt)}`;
  return (
    <div className="SaveBar">
      <span
        className={classNames(
          "SaveBar-state",
          hasChanges && !isSaving && "m-dirty",
        )}
        role="status"
      >
        {state}
      </span>
      <Button disabled={!hasChanges || isSaving} onClick={onDiscard}>
        Discard
      </Button>
      <Button
        look="primary"
        shortcut="Ctrl+S"
        disabled={isSaving}
        onClick={onSave}
      >
        Save
      </Button>
    </div>
  );
}
