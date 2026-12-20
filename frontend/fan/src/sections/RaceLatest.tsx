import type { RaceAnswer } from "~shared/apiTypes";
import { GeneralPreview } from "~/components/GeneralPreview";
import { LatestResult } from "~/components/LatestResult";
import { SectionColumns } from "~/components/SectionColumns";

type RaceLatestProps = { readonly answer: RaceAnswer };

/** The last finish, and the general classification after it. */
export function RaceLatest({ answer }: RaceLatestProps) {
  const { race, standings } = answer;
  const general = standings.find((preview) => preview.kind === "general");
  return (
    <SectionColumns isSplit>
      <LatestResult answer={answer} />
      {general && <GeneralPreview race={race.slug} general={general} />}
    </SectionColumns>
  );
}
