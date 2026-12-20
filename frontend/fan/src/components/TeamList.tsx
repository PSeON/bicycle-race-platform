import "./TeamList.scss";
import { Link } from "react-router";
import type { TeamSummary } from "~shared/apiTypes";
import { paths } from "~/paths";

type TeamListProps = {
  readonly race: string;
  readonly teams: readonly TeamSummary[];
};

export function TeamList({ race, teams }: TeamListProps) {
  return (
    <ul className="TeamList">
      {teams.map((team) => (
        <li key={team.slug}>
          <Link className="TeamList-team" to={paths.team(race, team.slug)}>
            {team.name}
          </Link>{" "}
          <span className="TeamList-country">{team.country}</span>
        </li>
      ))}
    </ul>
  );
}
