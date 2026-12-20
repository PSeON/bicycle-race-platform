import "./ClassificationTabs.scss";
import { NavLink } from "react-router";
import type { ClassificationKind } from "~shared/apiTypes";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { classificationNames } from "~/labels";
import { paths } from "~/paths";

type ClassificationTabsProps = {
  readonly race: string;
  readonly stage: number;
  readonly kinds: readonly ClassificationKind[];
};

/** Switches between the classifications after the same stage. */
export function ClassificationTabs({
  race,
  stage,
  kinds,
}: ClassificationTabsProps) {
  return (
    <nav className="ClassificationTabs" aria-label="Classifications">
      {kinds.map((kind) => (
        <NavLink
          key={kind}
          className="ClassificationTabs-tab"
          to={paths.standings(race, stage, kind)}
          preventScrollReset
        >
          <JerseyIcon kind={kind} />
          {classificationNames[kind]}
        </NavLink>
      ))}
    </nav>
  );
}
