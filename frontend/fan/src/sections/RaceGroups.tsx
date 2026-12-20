import "./RaceGroups.scss";
import type { Progress, RaceListItem } from "~shared/apiTypes";
import { Notice } from "~/atoms/Notice";
import { RaceCard } from "~/components/RaceCard";
import { SectionColumns } from "~/components/SectionColumns";

const groups: readonly { title: string; progress: readonly Progress[] }[] = [
  { title: "On now", progress: ["in progress"] },
  { title: "Upcoming", progress: ["upcoming"] },
  { title: "Finished", progress: ["finished", "cancelled"] },
];

type RaceGroupsProps = { readonly races: readonly RaceListItem[] };

/** All races, with the current ones first. */
export function RaceGroups({ races }: RaceGroupsProps) {
  return (
    <SectionColumns>
      {races.length === 0 && (
        <Notice title="There are no races yet">
          <p>Races appear here once an organiser publishes them.</p>
        </Notice>
      )}
      <div className="RaceGroups-groups">
        {groups.map(({ title, progress }) => {
          const found = races.filter((race) =>
            progress.includes(race.progress),
          );
          return (
            found.length > 0 && (
              <section key={title} className="RaceGroups-group">
                <h2>{title}</h2>
                <ul className="RaceGroups-races">
                  {found.map((race) => (
                    <RaceCard key={race.slug} race={race} />
                  ))}
                </ul>
              </section>
            )
          );
        })}
      </div>
    </SectionColumns>
  );
}
