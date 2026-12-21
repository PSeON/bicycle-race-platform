import "./Dialog.scss";
import { useEffect, useId, useRef, type ReactNode } from "react";

type DialogProps = {
  readonly isOpen: boolean;
  readonly title: string;
  readonly children: ReactNode;
  /** The buttons at the bottom, the main one last. */
  readonly actions?: ReactNode;
  /** Escape closes the dialog only if this is given. */
  readonly onCancel?: () => void;
};

/** A question or form that blocks the page until it is answered (UI-12). */
export function Dialog({
  isOpen,
  title,
  children,
  actions,
  onCancel,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Only these methods make the rest of the page inert and keep the focus inside.
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) {
      return;
    }
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      className="Dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel?.();
      }}
    >
      {isOpen && (
        <>
          <h2 className="Dialog-title" id={titleId}>
            {title}
          </h2>
          <div className="Dialog-body">{children}</div>
          {actions !== undefined && (
            <div className="Dialog-actions">{actions}</div>
          )}
        </>
      )}
    </dialog>
  );
}
