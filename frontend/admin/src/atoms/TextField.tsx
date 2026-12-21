import "./TextField.scss";
import type { ComponentProps } from "react";
import { classNames } from "~shared/classNames";

type TextFieldProps = Omit<ComponentProps<"input">, "className"> & {
  readonly isInvalid?: boolean;
  /** Numbers line up at the end. Entry is the larger, bold text of finish entry. */
  readonly look?: "text" | "number" | "entry";
};

/** A box to type in. Put it in a `Field`, which gives it a label. */
export function TextField({
  isInvalid = false,
  look = "text",
  ...props
}: TextFieldProps) {
  return (
    <input
      {...props}
      className={classNames(
        "TextField",
        isInvalid && "m-invalid",
        look === "number" && "m-number",
        look === "entry" && "m-entry",
      )}
      aria-invalid={isInvalid || undefined}
    />
  );
}
