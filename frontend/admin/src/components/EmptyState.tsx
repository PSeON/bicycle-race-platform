import "./EmptyState.scss";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/atoms/Icon";

type EmptyStateProps = {
  readonly icon: IconName;
  readonly title: string;
  /** Why it is empty and what to do next. */
  readonly children: ReactNode;
  /** One button, if there is something to do. */
  readonly action?: ReactNode;
};

/** What the form area shows when nothing is open. */
export function EmptyState({ icon, title, children, action }: EmptyStateProps) {
  return (
    <div className="EmptyState">
      <Icon name={icon} isLarge />
      <h1 className="EmptyState-title">{title}</h1>
      <p className="EmptyState-text">{children}</p>
      {action}
    </div>
  );
}
