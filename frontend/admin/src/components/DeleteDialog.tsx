import "./DeleteDialog.scss";
import { useState } from "react";
import { Button } from "~/atoms/Button";
import { Checkbox } from "~/atoms/Checkbox";
import { Field } from "~/atoms/Field";
import { Notice } from "~/atoms/Notice";
import { TextField } from "~/atoms/TextField";
import { Dialog } from "~/components/Dialog";
import {
  confirmationWord,
  deletedText,
  isConfirmed,
  type DeletionReport,
} from "~/deletion";
import type { EntityKind } from "~/entityKinds";
import type { ListItem } from "~/listView";

type DeleteDialogProps = {
  readonly kind: EntityKind;
  /** The ticked items, in the order of the list. */
  readonly items: readonly ListItem[];
  /** Races can take their teams and riders with them. */
  readonly canTakeCompetitors: boolean;
  readonly isBusy: boolean;
  /** What happened, once the items are deleted and something needs saying. */
  readonly report: DeletionReport | null;
  readonly onConfirm: (withCompetitors: boolean) => void;
  readonly onClose: () => void;
};

/**
 * Asks before deleting, and says what deleting does to each item (UI-12). Deleting what fans can
 * see also asks to type the item's name, or the number of items.
 */
export function DeleteDialog({
  kind,
  items,
  canTakeCompetitors,
  isBusy,
  report,
  onConfirm,
  onClose,
}: DeleteDialogProps) {
  const [typed, setTyped] = useState("");
  const [withCompetitors, setWithCompetitors] = useState(false);
  const word = confirmationWord(items);
  const [only] = items;
  const what =
    items.length === 1 && only !== undefined
      ? `the ${kind.one} ${only.title}`
      : `${String(items.length)} ${kind.title.toLowerCase()}`;

  if (report !== null) {
    const titles = new Map(items.map((item) => [item.key, item.title]));
    const [first] = report.deleted;
    return (
      <Dialog
        isOpen
        title="Deleted"
        onCancel={onClose}
        actions={
          <Button look="primary" onClick={onClose}>
            Close
          </Button>
        }
      >
        {report.deleted.length > 0 && (
          <p>
            {deletedText(
              report.deleted.length,
              kind,
              first === undefined ? undefined : titles.get(first),
            )}
          </p>
        )}
        {report.alsoDeleted.length > 0 && (
          <div className="DeleteDialog-group">
            <p>Also deleted, because they were in no other race:</p>
            <ul className="DeleteDialog-names">
              {report.alsoDeleted.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        )}
        {report.gone.length > 0 && (
          <Notice kind="info" title="Already deleted">
            Someone else deleted{" "}
            {report.gone.map((key) => titles.get(key) ?? key).join(", ")} first.
          </Notice>
        )}
        {report.failed.length > 0 && (
          <Notice kind="error" title="Not deleted">
            <ul className="DeleteDialog-names">
              {report.failed.map(({ key, message }) => (
                <li key={key}>
                  {titles.get(key) ?? key}: {message}
                </li>
              ))}
            </ul>
          </Notice>
        )}
      </Dialog>
    );
  }

  const canDelete = !isBusy && isConfirmed(typed, word);
  return (
    <Dialog
      isOpen
      title={`Delete ${what}?`}
      onCancel={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            look="danger"
            disabled={!canDelete}
            onClick={() => {
              onConfirm(withCompetitors);
            }}
          >
            {isBusy
              ? "Deleting…"
              : items.length === 1
                ? `Delete ${kind.one}`
                : `Delete ${String(items.length)} ${kind.title.toLowerCase()}`}
          </Button>
        </>
      }
    >
      <p>This cannot be undone. The change log keeps who deleted what.</p>
      <ul className="DeleteDialog-items">
        {items.map((item) => (
          <li key={item.key} className="DeleteDialog-item">
            <span className="DeleteDialog-title">{item.title}</span>
            <span className="DeleteDialog-effect">{item.deletion.effect}</span>
          </li>
        ))}
      </ul>
      {canTakeCompetitors && (
        <label className="DeleteDialog-option">
          <Checkbox
            checked={withCompetitors}
            onChange={(event) => {
              setWithCompetitors(event.target.checked);
            }}
          />
          Also delete their teams and riders that are in no other race
        </label>
      )}
      {word !== null && (
        <Field
          label={
            items.length === 1
              ? `Fans can see it. Type “${word}” to confirm.`
              : `Fans can see some of them. Type ${word}, the number of items, to confirm.`
          }
        >
          {(control) => (
            <TextField
              {...control}
              value={typed}
              autoComplete="off"
              onChange={(event) => {
                setTyped(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && canDelete) {
                  onConfirm(withCompetitors);
                }
              }}
            />
          )}
        </Field>
      )}
    </Dialog>
  );
}
