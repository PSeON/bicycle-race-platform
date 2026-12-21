import { useSyncExternalStore } from "react";
import { Button } from "~/atoms/Button";
import { Dialog } from "~/components/Dialog";
import { answerReloadQuestion, reloadQuestion } from "~/newRelease";

/** Asks before loading a new release, which would lose what has not been saved yet. */
export function NewReleaseDialog() {
  const question = useSyncExternalStore(
    reloadQuestion.subscribe,
    reloadQuestion.get,
  );
  return (
    <Dialog
      isOpen={question !== null}
      title="A new version is available"
      onCancel={() => {
        answerReloadQuestion(false);
      }}
      actions={
        <>
          <Button
            onClick={() => {
              answerReloadQuestion(false);
            }}
          >
            Not now
          </Button>
          <Button
            look="primary"
            onClick={() => {
              answerReloadQuestion(true);
            }}
          >
            Reload
          </Button>
        </>
      }
    >
      <p>
        This part of the app changed since you opened it. Reload the page to
        open it. Anything you have not saved yet is lost, so save first if you
        need to.
      </p>
    </Dialog>
  );
}
