import "./Tabs.scss";
import type { ReactNode } from "react";

type TabsProps = {
  /** What the tabs choose between, for screen readers. */
  readonly label: string;
  /** `TabLink`s, each with its own address. */
  readonly children: ReactNode;
};

/** Parts of one item side by side, with a line under the open one. */
export function Tabs({ label, children }: TabsProps) {
  return (
    <nav className="Tabs" aria-label={label}>
      {children}
    </nav>
  );
}
