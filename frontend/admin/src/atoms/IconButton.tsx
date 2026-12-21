import "./IconButton.scss";
import type { ComponentProps } from "react";
import { classNames } from "~shared/classNames";
import { Icon, type IconName } from "~/atoms/Icon";

type IconButtonProps = Omit<
  ComponentProps<"button">,
  "className" | "children" | "aria-label"
> & {
  readonly icon: IconName;
  /** What it does, for screen readers and as a tooltip. */
  readonly label: string;
  readonly isActive?: boolean;
};

/** A button with only an icon. */
export function IconButton({
  icon,
  label,
  isActive = false,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={classNames("IconButton", isActive && "m-active")}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} />
    </button>
  );
}
