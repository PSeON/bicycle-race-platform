import "./StartListForm.scss";
import { useReducer, useState } from "react";
import { useFetcher } from "react-router";
import type { RaceOutput } from "~shared/apiTypes";
import type { ApiResult } from "~/adminApi";
import { Button } from "~/atoms/Button";
import { Icon } from "~/atoms/Icon";
import { IconButton } from "~/atoms/IconButton";
import { Select } from "~/atoms/Select";
import { TextField } from "~/atoms/TextField";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { EmptyState } from "~/components/EmptyState";
import { FormSection } from "~/components/FormSection";
import { EditForm } from "~/components/EditForm";
import type { Competitors } from "~/setupRoutes";
import {
  describeStartList,
  draftFromRace,
  placeStartListErrors,
  startListReducer,
  startListToSave,
  type StartListAction,
} from "~/startListEntry";

const columns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
  { label: "Remove", width: "action", isHidden: true },
] as const;

const readOnlyColumns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
] as const;

type StartListFormProps = {
  readonly race: RaceOutput;
  readonly competitors: Competitors;
};

/** The teams, riders and start numbers of a race, before its first stage starts. */
export function StartListForm({ race, competitors }: StartListFormProps) {
  const fetcher = useFetcher<ApiResult<RaceOutput>>();
  const saved = draftFromRace(race);
  const [draft, dispatch] = useReducer(startListReducer, saved);
  const [hasChanges, setHasChanges] = useState(false);
  const [teamToAdd, setTeamToAdd] = useState("");
  const [unplaced, setUnplaced] = useState<readonly string[]>([]);
  const [handled, setHandled] = useState(fetcher.data);
  const isSaving = fetcher.state !== "idle";
  if (!isSaving && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === false) {
      const { placed, unplaced: others } = placeStartListErrors(
        fetcher.data.problem.fields,
        draft,
      );
      dispatch({ type: "showServerErrors", errors: placed });
      setUnplaced(others);
    }
  }
  const problem =
    !isSaving && fetcher.data?.ok === false ? fetcher.data.problem : null;

  const teams = new Map(competitors.teams.map((team) => [team.id, team]));
  const riders = new Map(competitors.riders.map((rider) => [rider.id, rider]));
  const described = describeStartList(draft, teams, riders);
  const inRace = new Set(draft.teams.map((team) => team.teamId));
  const chosen = new Set(
    draft.teams.flatMap((team) => team.riders.map((entry) => entry.riderId)),
  );
  const freeTeams = competitors.teams.filter((team) => !inRace.has(team.id));
  const isLocked = race.progress !== "upcoming";

  function change(action: StartListAction) {
    setHasChanges(true);
    dispatch(action);
  }

  return (
    <EditForm
      problem={problem}
      otherMessages={unplaced}
      hasChanges={hasChanges}
      isSaving={isSaving}
      readOnlyReason={
        isLocked
          ? "The start list can be changed only before the first stage starts. Later withdrawals are recorded with the results."
          : null
      }
      onSave={() => {
        if (described.hasProblems) {
          return;
        }
        void fetcher.submit(
          { intent: "saveStartList", body: startListToSave(draft) },
          {
            method: "POST",
            encType: "application/json",
            action: `/races/${encodeURIComponent(race.slug)}`,
          },
        );
      }}
      onDiscard={() => {
        dispatch({ type: "reset", draft: saved });
        setHasChanges(false);
        setUnplaced([]);
      }}
    >
      {draft.teams.length === 0 && (
        <EmptyState icon="team" title="No teams yet">
          Add the teams of the race, then their riders. Start numbers follow the
          usual order: 1 to 9 for the first team, 11 to 19 for the second.
        </EmptyState>
      )}
      {described.teams.map(
        ({ team, details, entries, problem: teamProblem }) => (
          <FormSection
            key={team.key}
            title={details?.name ?? "A deleted team"}
            description={
              teamProblem ??
              `${details?.code ?? ""} · ${String(entries.length)} ${entries.length === 1 ? "rider" : "riders"}`
            }
            isFlush
          >
            {entries.length > 0 && (
              <DataTable columns={isLocked ? readOnlyColumns : columns}>
                {entries.map(({ entry, numberProblem, riderProblem }) => {
                  const rowProblem = numberProblem ?? riderProblem;
                  const rider = riders.get(Number(entry.riderId));
                  return (
                    <DataTableRow
                      key={entry.key}
                      state={rowProblem === null ? "normal" : "invalid"}
                    >
                      <DataTableCell>
                        <TextField
                          look="entry"
                          inputMode="numeric"
                          autoComplete="off"
                          value={entry.startNumber}
                          readOnly={isLocked}
                          isInvalid={numberProblem !== null}
                          aria-label={`Start number of ${rider?.name ?? "the new rider"}`}
                          onChange={(event) => {
                            change({
                              type: "changeRider",
                              key: entry.key,
                              change: { startNumber: event.target.value },
                            });
                          }}
                        />
                      </DataTableCell>
                      <DataTableCell>
                        <div className="StartListForm-rider">
                          <Select
                            value={entry.riderId}
                            disabled={isLocked}
                            aria-label={`Rider with No. ${entry.startNumber}`}
                            aria-invalid={riderProblem !== null || undefined}
                            onChange={(event) => {
                              change({
                                type: "changeRider",
                                key: entry.key,
                                change: { riderId: event.target.value },
                              });
                            }}
                          >
                            <option value="">Choose a rider</option>
                            {competitors.riders
                              .filter(
                                (one) =>
                                  String(one.id) === entry.riderId ||
                                  !chosen.has(String(one.id)),
                              )
                              .map((one) => (
                                <option key={one.id} value={one.id}>
                                  {one.teamName === null
                                    ? one.name
                                    : `${one.name} · ${one.teamName}`}
                                </option>
                              ))}
                          </Select>
                          {rowProblem !== null && (
                            <span className="StartListForm-problem">
                              {rowProblem}
                            </span>
                          )}
                        </div>
                      </DataTableCell>
                      {!isLocked && (
                        <DataTableCell>
                          <IconButton
                            icon="trash"
                            label={`Remove ${rider?.name ?? "this rider"}`}
                            onClick={() => {
                              change({ type: "removeRider", key: entry.key });
                            }}
                          />
                        </DataTableCell>
                      )}
                    </DataTableRow>
                  );
                })}
              </DataTable>
            )}
            {!isLocked && (
              <div className="StartListForm-teamActions">
                <Button
                  isSmall
                  onClick={() => {
                    change({ type: "addRider", teamKey: team.key });
                  }}
                >
                  <Icon name="plus" />
                  Add rider
                </Button>
                <Button
                  isSmall
                  look="quiet"
                  onClick={() => {
                    change({ type: "removeTeam", key: team.key });
                  }}
                >
                  Remove team
                </Button>
              </div>
            )}
          </FormSection>
        ),
      )}
      {!isLocked && (
        <div className="StartListForm-addTeam">
          <span className="StartListForm-teamChoice">
            <Select
              aria-label="Team to add"
              value={teamToAdd}
              onChange={(event) => {
                setTeamToAdd(event.target.value);
              }}
            >
              <option value="">Choose a team to add</option>
              {freeTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Select>
          </span>
          <Button
            disabled={teamToAdd === ""}
            onClick={() => {
              change({ type: "addTeam", teamId: Number(teamToAdd) });
              setTeamToAdd("");
            }}
          >
            <Icon name="plus" />
            Add team
          </Button>
        </div>
      )}
    </EditForm>
  );
}
