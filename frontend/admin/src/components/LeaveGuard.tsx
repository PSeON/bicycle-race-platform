import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '~/atoms/Button';
import { Dialog } from '~/components/Dialog';

type LeaveGuardProps = {
  /** True while the form has changes that are not saved. */
  readonly hasChanges: boolean;
};

/**
 * Asks before leaving a form with unsaved changes (UI-13): in the app with a dialog, and when
 * closing or reloading the tab with the browser's own question.
 */
export function LeaveGuard({ hasChanges }: LeaveGuardProps) {
  // Changing only the filter or sort order of the list keeps the form open, so it may go ahead.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasChanges && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!hasChanges) {
      return;
    }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [hasChanges]);

  return (
    <Dialog
      isOpen={blocker.state === 'blocked'}
      title="Leave without saving?"
      onCancel={() => {
        blocker.reset?.();
      }}
      actions={
        <>
          <Button
            look="danger"
            onClick={() => {
              blocker.proceed?.();
            }}
          >
            Discard changes
          </Button>
          <Button
            look="primary"
            onClick={() => {
              blocker.reset?.();
            }}
          >
            Keep editing
          </Button>
        </>
      }
    >
      <p>The changes on this page are not saved. Leaving discards them.</p>
    </Dialog>
  );
}
