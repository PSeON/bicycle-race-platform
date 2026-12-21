import { useEffect } from 'react';
import { useRevalidator } from 'react-router';
import type { RaceOutput, ResultsOutput, StageOutput, UserOutput } from '~shared/apiTypes';
import { canRecordResults } from '~/permissions';

/** How often the results are loaded again while a simulation records them. */
const reloadInterval = 2000;

/** Whether the user can have a stage played out: the next one, with nothing recorded yet. */
export function canSimulate(
  user: UserOutput,
  race: Pick<RaceOutput, 'isPublished' | 'stages'>,
  stage: Pick<StageOutput, 'number' | 'progress'>,
  results: Pick<ResultsOutput, 'version' | 'isSimulationRunning'>,
): boolean {
  const isNext = race.stages
    .filter(other => other.number < stage.number)
    .every(other => other.progress === 'finished' || other.progress === 'cancelled');
  return (
    user.isDemo &&
    canRecordResults(user.role) &&
    race.isPublished &&
    results.version === 0 &&
    !results.isSimulationRunning &&
    (stage.progress === 'in progress' || (stage.progress === 'upcoming' && isNext))
  );
}

/** Shows each result as the simulation records it, by loading the page's data again. */
export function useSimulationUpdates(isRunning: boolean): void {
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void revalidate();
      }
    }, reloadInterval);
    return () => {
      clearInterval(timer);
    };
  }, [isRunning, revalidate]);
}
