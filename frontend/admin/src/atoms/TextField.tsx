import "./TextField.scss";
import type { ComponentProps } from "react";
import { classNames } from "~shared/classNames";

type TextFieldProps = Omit<ComponentProps<"input">, "className"> & {
  readonly isInvalid?: boolean;
  /**
   * Numbers line up at the end. Entry is the larger, bold text of finish entry. Search leaves
   * room for the icon of a `SearchField`.
   */
  readonly look?: "text" | "number" | "entry" | "search";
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
        look === "search" && "m-search",
      )}
      aria-invalid={isInvalid || undefined}
    />
  );
}
