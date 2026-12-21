import "./RaceStatus.scss";
import { Link } from "react-router";
import type { RaceOutput } from "~shared/apiTypes";
import { Button } from "~/atoms/Button";
import { Icon } from "~/atoms/Icon";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { FormSection } from "~/components/FormSection";
import { useRaceCommands } from "~/raceCommands";

type RaceStatusProps = { readonly race: RaceOutput };

/** Where each publishing problem is fixed. */
function placeOf(
  problem: string,
): { readonly to: string; readonly label: string } | null {
  if (/start list/i.test(problem)) {
    return { to: "start-list", label: "Open the start list" };
  }
  if (/stage/i.test(problem)) {
    return { to: "stages", label: "Open the stages" };
  }
  return null;
}

const questions: Record<
  string,
  {
    readonly title: string;
    readonly text: string;
    readonly label: string;
    readonly isDanger?: boolean;
  }
> = {
  publish: {
    title: "Publish the race?",
    text: "The race, its stages and its start list become visible to everyone on the fan site. They can still be changed afterwards.",
    label: "Publish race",
  },
  finish: {
    title: "Mark the race as finished?",
    text: "Fans see the race as finished, with its final standings. Commissaires can still correct results.",
    label: "Finish race",
  },
  cancel: {
    title: "Cancel the race?",
    text: "Every stage that is not finished is cancelled and counts towards no classification. The race page stays and shows that it was cancelled. This cannot be undone.",
    label: "Cancel race",
    isDanger: true,
  },
};

/** Publishing a draft, or the progress of a published race, with the actions that move it on. */
export function RaceStatus({ race }: RaceStatusProps) {
  const commands = useRaceCommands(race.slug);
  const question =
    commands.asked === null ? undefined : questions[commands.asked.intent];
  const canFinish =
    race.progress === "in progress" &&
    race.stages.every(
      (stage) =>
        stage.progress === "finished" || stage.progress === "cancelled",
    );

  return (
    <>
      {race.isPublished ? (
        <FormSection
          title="Progress"
          description="Stages are started and finished on the Stages tab. Starting the first stage starts the race."
        >
          <div className="RaceStatus-actions">
            {race.progress === "in progress" && (
              <Button
                disabled={!canFinish}
                title={
                  canFinish ? undefined : "Finish or cancel every stage first."
                }
                onClick={() => {
                  commands.ask({ intent: "finish" });
                }}
              >
                Finish race…
              </Button>
            )}
            {(race.progress === "upcoming" ||
              race.progress === "in progress") && (
              <Button
                look="danger"
                onClick={() => {
                  commands.ask({ intent: "cancel" });
                }}
              >
                Cancel race…
              </Button>
            )}
            {(race.progress === "finished" ||
              race.progress === "cancelled") && (
              <p className="RaceStatus-note">
                The race is {race.progress}. Its details can still be corrected.
              </p>
            )}
          </div>
        </FormSection>
      ) : (
        <FormSection
          title="Publishing"
          description="Nobody else sees a draft. Publishing shows the race on the fan site."
        >
          {race.publishingProblems.length > 0 ? (
            <ul
              className="RaceStatus-problems"
              aria-label="Needed before publishing"
            >
              {race.publishingProblems.map((problem) => {
                const place = placeOf(problem);
                return (
                  <li key={problem} className="RaceStatus-problem">
                    <Icon name="warning" />
                    <span>{problem}</span>
                    {place !== null && (
                      <Link className="RaceStatus-link" to={place.to}>
                        {place.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="RaceStatus-ready">
              <Icon name="check" />
              Everything needed is there.
            </p>
          )}
          <div className="RaceStatus-actions">
            <Button
              look="primary"
              disabled={race.publishingProblems.length > 0}
              onClick={() => {
                commands.ask({ intent: "publish" });
              }}
            >
              Publish…
            </Button>
          </div>
        </FormSection>
      )}
      <ConfirmDialog
        isOpen={question !== undefined}
        title={question?.title ?? ""}
        confirmLabel={question?.label ?? ""}
        isDanger={question?.isDanger ?? false}
        isBusy={commands.isBusy}
        problem={commands.problem}
        onConfirm={commands.confirm}
        onCancel={commands.cancel}
      >
        <p>{question?.text}</p>
      </ConfirmDialog>
    </>
  );
}
