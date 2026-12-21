import "./ChangeLogEntry.scss";
import { Link } from "react-router";
import type { ChangeOutput } from "~shared/apiTypes";
import { formatMoment } from "~shared/formatting/dates";
import { describeValues } from "~/changeLog";

type ChangeLogEntryProps = {
  readonly change: ChangeOutput;
  readonly showsRace: boolean;
};

/** One change: when, who, what, and the values before and after. */
export function ChangeLogEntry({ change, showsRace }: ChangeLogEntryProps) {
  const rows = describeValues(change.oldValue, change.newValue);
  return (
    <li className="ChangeLogEntry">
      <time className="ChangeLogEntry-time" dateTime={change.at}>
        {formatMoment(change.at)}
      </time>
      <div className="ChangeLogEntry-main">
        <p className="ChangeLogEntry-what">
          <span className="ChangeLogEntry-who">{change.by}</span>{" "}
          {change.action}
          {change.isSimulated && (
            <span className="ChangeLogEntry-tag">by the simulation</span>
          )}
        </p>
        {showsRace && change.raceName != null && (
          <p className="ChangeLogEntry-race">
            {change.raceSlug != null ? (
              <Link
                className="ChangeLogEntry-raceLink"
                to={`/races/${encodeURIComponent(change.raceSlug)}/changes`}
              >
                {change.raceName}
              </Link>
            ) : (
              `${change.raceName}, deleted`
            )}
          </p>
        )}
        {rows.length > 0 && (
          <details className="ChangeLogEntry-details">
            <summary className="ChangeLogEntry-summary">
              Before and after
            </summary>
            <table className="ChangeLogEntry-values">
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Before</th>
                  <th scope="col">After</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td className="ChangeLogEntry-old">{row.old ?? "–"}</td>
                    <td>{row.new ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>
    </li>
  );
}
