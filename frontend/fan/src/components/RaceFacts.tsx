import "./RaceFacts.scss";
import type { RaceAnswer } from "~shared/apiTypes";
import { formatDays } from "~shared/formatting/dates";
import { ProgressLabel } from "~/atoms/ProgressLabel";

type RaceFactsProps = { readonly answer: RaceAnswer };

/** When and where a race takes place. */
export function RaceFacts({ answer }: RaceFactsProps) {
  const { race, startDate, endDate, countries } = answer;
  return (
    <p className="RaceFacts">
      <ProgressLabel progress={race.progress} />
      {/* The only stage of a classic shows its date itself. */}
      {race.format !== "classic" && `${formatDays(startDate, endDate)} · `}
      {countries.join(", ")}
    </p>
  );
}
