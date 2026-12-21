import "./Button.scss";
import type { ComponentProps } from "react";
import { classNames } from "~shared/classNames";

type ButtonProps = Omit<ComponentProps<"button">, "className"> & {
  /** Primary is the one main action of a screen. Danger deletes. Quiet is for minor actions. */
  readonly look?: "default" | "primary" | "danger" | "quiet";
  readonly isSmall?: boolean;
  /** The keyboard shortcut, shown after the words, such as "Ctrl+S". */
  readonly shortcut?: string;
};

/** An action. A form's buttons do nothing on their own unless they say `type="submit"`. */
export function Button({
  look = "default",
  isSmall = false,
  shortcut,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      // The default "submit" saves forms by accident, so a button must ask for it.
      type={type}
      className={classNames(
        "Button",
        look === "primary" && "m-primary",
        look === "danger" && "m-danger",
        look === "quiet" && "m-quiet",
        isSmall && "m-small",
      )}
    >
      {children}
      {shortcut !== undefined && <kbd className="Button-key">{shortcut}</kbd>}
    </button>
  );
}
