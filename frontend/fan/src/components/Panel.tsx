import "./Panel.scss";
import { type ReactNode, useId } from "react";

type PanelProps = {
  readonly title: ReactNode;
  /** A status or short note next to the title. */
  readonly note?: ReactNode;
  readonly children: ReactNode;
};

/** A titled part of a page. */
export function Panel({ title, note, children }: PanelProps) {
  const titleId = useId();
  return (
    <section className="Panel" aria-labelledby={titleId}>
      <div className="Panel-top">
        <h2 id={titleId} className="Panel-title">
          {title}
        </h2>
        {note}
      </div>
      {children}
    </section>
  );
}
