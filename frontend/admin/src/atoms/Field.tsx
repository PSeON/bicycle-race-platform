import "./Field.scss";
import { useId, type ReactNode } from "react";

/** What a field passes to its control, so the label, hint and error belong to it. */
export type FieldControl = {
  readonly id: string;
  readonly "aria-describedby": string | undefined;
  readonly isInvalid: boolean;
};

type FieldProps = {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly isOptional?: boolean;
  readonly children: (control: FieldControl) => ReactNode;
};

/** A label above a control, with a hint and an error below it. */
export function Field({
  label,
  hint,
  error,
  isOptional = false,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [
    error !== undefined && errorId,
    hint !== undefined && hintId,
  ].filter((part) => part !== false);
  return (
    <div className="Field">
      <label className="Field-label" htmlFor={id}>
        {label}
        {isOptional && <span className="Field-optional"> (optional)</span>}
      </label>
      {children({
        id,
        "aria-describedby":
          describedBy.length > 0 ? describedBy.join(" ") : undefined,
        isInvalid: error !== undefined,
      })}
      {error !== undefined && (
        <p className="Field-error" id={errorId}>
          {error}
        </p>
      )}
      {hint !== undefined && (
        <p className="Field-hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}
