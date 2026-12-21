import "./index.scss";
import { Link, useLocation, useRouteLoaderData } from "react-router";
import type { RaceOutput, StageOutput } from "~shared/apiTypes";
import { formatShortDay } from "~shared/formatting/dates";
import { Button } from "~/atoms/Button";
import { Icon } from "~/atoms/Icon";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { EmptyState } from "~/components/EmptyState";
import { FormSection } from "~/components/FormSection";
import { stageTypeNames } from "~/labels";
import { useRaceCommands } from "~/raceCommands";
import { raceRoute } from "~/resultRoutes";
import { useUser } from "~/session";
import type { Command } from "~/setupRoutes";

const columns = [
  { label: "No.", width: "position" },
  { label: "Day", width: "gap" },
  { label: "Route" },
  { label: "Progress", width: "label" },
] as const;

const columnsWithActions = [
  ...columns,
  { label: "Actions", width: "choice", isHidden: true },
] as const;

function question(command: Command, race: RaceOutput) {
  const stage = `stage ${String(command.stage)}`;
  switch (command.intent) {
    case "startStage":
      return {
        title: `Start ${stage}?`,
        text:
          race.progress === "upcoming"
            ? "This is the first stage, so the race starts too. The start list is then locked: later withdrawals are recorded by the commissaires."
            : "Fans see the stage as in progress, and commissaires can record its results.",
        label: "Start stage",
      };
    case "finishStage":
      return {
        title: `Mark ${stage} as finished?`,
        text: "Do this when the last rider has finished. Commissaires can then confirm the results. Finishing does not make them official.",
        label: "Finish stage",
      };
    default:
      return {
        title: `Cancel ${stage}?`,
        text: "The stage counts towards no classification, even if results were recorded. Its page stays and shows that it was cancelled. This cannot be undone.",
        label: "Cancel stage",
        isDanger: true,
      };
  }
}

/** The stages of a race, with the actions that run a race day (flow 2). */
export function StagesPage() {
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const user = useUser();
  const { search } = useLocation();
  const commands = useRaceCommands(race?.slug ?? "");
  if (race === undefined) {
    return null;
  }
  const isOrganiser = user.role === "organiser";
  const canAdd =
    isOrganiser &&
    race.progress === "upcoming" &&
    !(race.format === "classic" && race.stages.length > 0);
  const asked = commands.asked === null ? null : question(commands.asked, race);
  const next = race.stages.find((stage) => stage.progress === "upcoming");
  const hasActions = isOrganiser && race.isPublished;

  function actions(stage: StageOutput) {
    if (!isOrganiser || !race?.isPublished) {
      return null;
    }
    const ask = (intent: string) => () => {
      commands.ask({ intent, stage: stage.number });
    };
    return (
      <span className="StagesPage-actions">
        {stage.progress === "upcoming" && stage === next && (
          <Button isSmall onClick={ask("startStage")}>
            Start…
          </Button>
        )}
        {stage.progress === "in progress" && (
          <Button isSmall onClick={ask("finishStage")}>
            Finish…
          </Button>
        )}
        {(stage.progress === "upcoming" ||
          stage.progress === "in progress") && (
          <Button isSmall look="quiet" onClick={ask("cancelStage")}>
            Cancel…
          </Button>
        )}
      </span>
    );
  }

  const addButton = canAdd && (
    <Button to={`new${search}`}>
      <Icon name="plus" />
      Add stage
    </Button>
  );
  if (race.stages.length === 0) {
    return (
      <EmptyState icon="flag" title="No stages yet" action={addButton}>
        {race.format === "classic"
          ? "A classic has one stage: its day, route and finish."
          : "Add the stages in any order. They are numbered by their start time."}
      </EmptyState>
    );
  }
  return (
    <>
      <FormSection
        title="Stages"
        description={
          !isOrganiser
            ? "Stages are run by the organiser. Results are recorded on the Results tab."
            : race.isPublished
              ? "Start each stage when it begins, and finish it when the last rider is in."
              : "Stages are numbered by their start time. Publish the race to start them."
        }
        isFlush
      >
        <DataTable columns={hasActions ? columnsWithActions : columns}>
          {race.stages.map((stage) => (
            <DataTableRow key={stage.id}>
              <DataTableCell isMuted>{stage.number}</DataTableCell>
              <DataTableCell>{formatShortDay(stage.date)}</DataTableCell>
              <DataTableCell>
                {isOrganiser ? (
                  <Link
                    className="StagesPage-link"
                    to={`${String(stage.id)}${search}`}
                  >
                    {`${stage.startCity} – ${stage.finishCity}`}
                  </Link>
                ) : (
                  `${stage.startCity} – ${stage.finishCity}`
                )}
                <span className="StagesPage-meta">
                  {`${stageTypeNames[stage.type]} · ${String(stage.distanceKm)} km`}
                </span>
              </DataTableCell>
              <DataTableCell>
                <ProgressLabel progress={stage.progress} />
              </DataTableCell>
              {hasActions && <DataTableCell>{actions(stage)}</DataTableCell>}
            </DataTableRow>
          ))}
        </DataTable>
      </FormSection>
      {addButton !== false && <div className="StagesPage-add">{addButton}</div>}
      <ConfirmDialog
        isOpen={asked !== null}
        title={asked?.title ?? ""}
        confirmLabel={asked?.label ?? ""}
        isDanger={asked?.isDanger ?? false}
        isBusy={commands.isBusy}
        problem={commands.problem}
        onConfirm={commands.confirm}
        onCancel={commands.cancel}
      >
        <p>{asked?.text}</p>
      </ConfirmDialog>
    </>
  );
}
