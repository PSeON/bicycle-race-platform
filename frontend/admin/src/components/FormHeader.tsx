import "./FormHeader.scss";
import type { ReactNode } from "react";
import { Link, type To } from "react-router";

type FormHeaderProps = {
  /** The list the item belongs to, as the start of the trail. */
  readonly listTitle: string;
  readonly listTo: To;
  readonly title: string;
  /** Status labels beside the title. */
  readonly labels?: ReactNode;
  /** Actions on the whole item, the main one last. */
  readonly actions?: ReactNode;
};

/** The top of a form: where the item sits, its name, its labels and its actions. */
export function FormHeader({
  listTitle,
  listTo,
  title,
  labels,
  actions,
}: FormHeaderProps) {
  return (
    <header className="FormHeader">
      <nav className="FormHeader-trail" aria-label="Breadcrumb">
        <Link className="FormHeader-trailLink" to={listTo}>
          {listTitle}
        </Link>
        <span aria-hidden="true">›</span>
        <span>{title}</span>
      </nav>
      <div className="FormHeader-top">
        <h1 className="FormHeader-title">{title}</h1>
        <span className="FormHeader-labels">{labels}</span>
        {actions !== undefined && (
          <span className="FormHeader-actions">{actions}</span>
        )}
      </div>
    </header>
  );
}
