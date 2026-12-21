import "./FormSection.scss";
import { useId, type ReactNode } from "react";
import { classNames } from "~shared/classNames";

type FormSectionProps = {
  readonly title: string;
  readonly description?: ReactNode;
  /** Without padding, for a table that runs to the edges. */
  readonly isFlush?: boolean;
  readonly children: ReactNode;
};

/** A white panel that groups the fields of one topic. */
export function FormSection({
  title,
  description,
  isFlush = false,
  children,
}: FormSectionProps) {
  const titleId = useId();
  return (
    <section className="FormSection" aria-labelledby={titleId}>
      <header className="FormSection-header">
        <h2 className="FormSection-title" id={titleId}>
          {title}
        </h2>
        {description !== undefined && (
          <p className="FormSection-description">{description}</p>
        )}
      </header>
      <div className={classNames("FormSection-body", isFlush && "m-flush")}>
        {children}
      </div>
    </section>
  );
}
