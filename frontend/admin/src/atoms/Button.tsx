import "./Button.scss";
import type { ComponentProps } from "react";
import { Link, type LinkProps } from "react-router";
import { classNames } from "~shared/classNames";

type ButtonLook = {
  /** Primary is the one main action of a screen. Danger deletes. Quiet is for minor actions. */
  readonly look?: "default" | "primary" | "danger" | "quiet";
  readonly isSmall?: boolean;
  /** The keyboard shortcut, shown after the words, such as "Ctrl+S". */
  readonly shortcut?: string;
};

type ButtonProps = ButtonLook &
  (
    | ({ readonly to?: undefined } & Omit<
        ComponentProps<"button">,
        "className"
      >)
    | Omit<LinkProps, "className">
  );

/**
 * An action, or with `to` a link that looks like one, such as New. A form's buttons do nothing on
 * their own unless they say `type="submit"`.
 */
export function Button({
  look = "default",
  isSmall = false,
  shortcut,
  children,
  ...props
}: ButtonProps) {
  const className = classNames(
    "Button",
    look === "primary" && "m-primary",
    look === "danger" && "m-danger",
    look === "quiet" && "m-quiet",
    isSmall && "m-small",
  );
  const content = (
    <>
      {children}
      {shortcut !== undefined && <kbd className="Button-key">{shortcut}</kbd>}
    </>
  );
  if (props.to !== undefined) {
    return (
      <Link {...props} className={className}>
        {content}
      </Link>
    );
  }
  const { type = "button", ...buttonProps } = props;
  return (
    // The default "submit" saves forms by accident, so a button must ask for it.
    <button {...buttonProps} type={type} className={className}>
      {content}
    </button>
  );
}
