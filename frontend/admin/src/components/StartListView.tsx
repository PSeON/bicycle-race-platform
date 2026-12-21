import type { RaceOutput } from "~shared/apiTypes";
import { StartNumber } from "~/atoms/StartNumber";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { EmptyState } from "~/components/EmptyState";
import { FormSection } from "~/components/FormSection";

const readOnlyColumns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
] as const;

/** The start list of a race as it is saved, for those who cannot change it. */
export function StartListView({ race }: { readonly race: RaceOutput }) {
  if (race.teams.length === 0) {
    return (
      <EmptyState icon="team" title="No start list yet">
        The organiser adds the teams and their riders.
      </EmptyState>
    );
  }
  return (
    <>
      {race.teams.map((team) => (
        <FormSection
          key={team.teamId}
          title={team.name}
          description={team.code}
          isFlush
        >
          <DataTable columns={readOnlyColumns}>
            {team.riders.map((rider) => (
              <DataTableRow key={rider.riderId}>
                <DataTableCell>
                  <StartNumber number={rider.startNumber} />
                </DataTableCell>
                <DataTableCell>{rider.name}</DataTableCell>
              </DataTableRow>
            ))}
          </DataTable>
        </FormSection>
      ))}
    </>
  );
}
