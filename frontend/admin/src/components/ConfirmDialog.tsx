import type { ReactNode } from "react";
import type { ApiProblem } from "~/adminApi";
import { Button } from "~/atoms/Button";
import { Notice } from "~/atoms/Notice";
import { Dialog } from "~/components/Dialog";

type ConfirmDialogProps = {
  readonly isOpen: boolean;
  readonly title: string;
  /** What will happen, in a sentence or two (UI-12). */
  readonly children: ReactNode;
  /** The words of the button, such as "Publish race". */
  readonly confirmLabel: string;
  readonly isDanger?: boolean;
  readonly isBusy: boolean;
  readonly problem: ApiProblem | null;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

/** Asks before an action with consequences, and says why it failed if it did. */
export function ConfirmDialog({
  isOpen,
  title,
  children,
  confirmLabel,
  isDanger = false,
  isBusy,
  problem,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      title={title}
      onCancel={onCancel}
      actions={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          <Button
            look={isDanger ? "danger" : "primary"}
            disabled={isBusy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {problem !== null && <Notice kind="error">{problem.message}</Notice>}
    </Dialog>
  );
}
