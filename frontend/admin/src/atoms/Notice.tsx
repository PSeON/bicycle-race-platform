import "./Notice.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";
import { Icon, type IconName } from "~/atoms/Icon";

type NoticeKind = "info" | "warning" | "error" | "success";

const icons: Record<NoticeKind, IconName> = {
  info: "info",
  warning: "warning",
  error: "warning",
  success: "check",
};

type NoticeProps = {
  readonly kind?: NoticeKind;
  readonly title?: string;
  readonly children?: ReactNode;
  /** Buttons that answer the message, such as "Load the saved results". */
  readonly actions?: ReactNode;
};

/**
 * A message inside a form or page. Errors are announced at once, other changes when the
 * screen reader is free.
 */
export function Notice({
  kind = "info",
  title,
  children,
  actions,
}: NoticeProps) {
  return (
    <div
      className={classNames(
        "Notice",
        kind === "warning" && "m-warning",
        kind === "error" && "m-error",
        kind === "success" && "m-success",
      )}
      role={kind === "error" ? "alert" : kind === "info" ? undefined : "status"}
    >
      <span className="Notice-icon">
        <Icon name={icons[kind]} />
      </span>
      <div className="Notice-body">
        {title !== undefined && <span className="Notice-title">{title}</span>}
        {children}
        {actions !== undefined && (
          <div className="Notice-actions">{actions}</div>
        )}
      </div>
    </div>
  );
}
