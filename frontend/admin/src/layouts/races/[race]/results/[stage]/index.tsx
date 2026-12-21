import './index.scss';
import { Fragment, useState } from 'react';
import {
  Outlet,
  useFetcher,
  useLoaderData,
  useLocation,
  useNavigate,
  useParams,
  useRouteLoaderData,
} from 'react-router';
import type { RaceOutput, ResultsOutput } from '~shared/apiTypes';
import type { ApiResult } from '~/adminApi';
import { Button } from '~/atoms/Button';
import { Notice } from '~/atoms/Notice';
import { ProgressLabel } from '~/atoms/ProgressLabel';
import { ResultStatusLabel } from '~/atoms/ResultStatusLabel';
import { Select } from '~/atoms/Select';
import { Dialog } from '~/components/Dialog';
import { SimulateButton } from '~/components/SimulateButton';
import { TabLink } from '~/components/TabLink';
import { Tabs } from '~/components/Tabs';
import { canRecordResults } from '~/permissions';
import { raceRoute, type StageResultsContext } from '~/resultRoutes';
import { useUser } from '~/session';
import { canSimulate, useSimulationUpdates } from '~/simulation';
import { buildStageRiders } from '~/startList';

/** The results of one stage: which stage, how final they are, and a tab for each section. */
export function StageResultsLayout() {
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const results = useLoaderData<ResultsOutput>();
  const user = useUser();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const confirmation = useFetcher<ApiResult<ResultsOutput>>();
  const [isConfirming, setIsConfirming] = useState(false);
  const [handled, setHandled] = useState(confirmation.data);
  if (confirmation.state === 'idle' && confirmation.data !== handled) {
    setHandled(confirmation.data);
    if (confirmation.data?.ok === true) {
      setIsConfirming(false);
    }
  }

  useSimulationUpdates(results.isSimulationRunning);

  const stageNumber = Number(useParams().stage);
  const stage = race?.stages.find(candidate => candidate.number === stageNumber);
  if (race === undefined || stage === undefined) {
    throw new Error('This stage is not part of the race.');
  }

  const canRecord = canRecordResults(user.role);
  const readOnlyReason = !canRecord
    ? 'Only commissaires record results. These are the results as they were last saved.'
    : results.isSimulationRunning
      ? 'Results can be changed once the simulation has finished.'
      : stage.progress === 'upcoming'
        ? 'Results can be recorded once the stage is in progress.'
        : stage.progress === 'cancelled'
          ? 'This stage was cancelled, so it has no results.'
          : null;
  const context: StageResultsContext = {
    race,
    stage,
    results,
    riders: buildStageRiders(race, results.ridersInRace),
    readOnlyReason,
  };
  const confirmBlocker =
    stage.progress !== 'finished'
      ? 'Results can be confirmed once the organiser has marked the stage as finished.'
      : !results.isFinishRecorded
        ? 'Record the finish before confirming the results.'
        : null;
  const base = `/races/${encodeURIComponent(race.slug)}/results/${String(stage.number)}`;
  const problem = confirmation.data?.ok === false ? confirmation.data.problem : null;

  return (
    <div className="StageResultsLayout">
      <div className="StageResultsLayout-bar">
        <span className="StageResultsLayout-stage">
          <Select
            aria-label="Stage"
            value={stage.number}
            onChange={event => {
              void navigate(
                `/races/${encodeURIComponent(race.slug)}/results/${event.target.value}${search}`,
              );
            }}
          >
            {race.stages.map(option => (
              <option key={option.id} value={option.number}>
                {`Stage ${String(option.number)} · ${option.startCity} – ${option.finishCity}`}
              </option>
            ))}
          </Select>
        </span>
        <ProgressLabel progress={stage.progress} />
        {results.status === null ? (
          <span className="StageResultsLayout-none">Nothing recorded yet</span>
        ) : (
          <ResultStatusLabel status={results.status} />
        )}
        <span className="StageResultsLayout-spacer" />
        {canSimulate(user, race, stage, results) && (
          <SimulateButton stageNumber={stage.number} action={base} />
        )}
        {canRecord && results.status === 'provisional' && (
          <Button
            look="primary"
            disabled={confirmBlocker !== null}
            title={confirmBlocker ?? undefined}
            onClick={() => {
              setIsConfirming(true);
            }}
          >
            Confirm results…
          </Button>
        )}
      </div>
      {results.isSimulationRunning && (
        <Notice title="This stage is being simulated">
          <p>
            Sprints, climbs and the finish appear here and on the fan site as the riders reach them.
          </p>
        </Notice>
      )}
      <Tabs label="Parts of the results">
        <TabLink to={`${base}${search}`} isEnd>
          Finish
        </TabLink>
        {stage.locations.map(location => (
          <TabLink key={location.id} to={`${base}/locations/${String(location.id)}${search}`}>
            {`${location.kind === 'sprint' ? 'Sprint' : 'Climb'}: ${location.name}`}
          </TabLink>
        ))}
        <TabLink to={`${base}/withdrawals${search}`}>Out of the race</TabLink>
        <TabLink to={`${base}/penalties${search}`}>Penalties</TabLink>
      </Tabs>
      {/* Another stage or section starts with its own saved results. */}
      <Fragment key={pathname}>
        <Outlet context={context} />
      </Fragment>
      <Dialog
        isOpen={isConfirming}
        title={`Confirm the results of stage ${String(stage.number)}?`}
        onCancel={() => {
          setIsConfirming(false);
        }}
        actions={
          <>
            <Button
              onClick={() => {
                setIsConfirming(false);
              }}
            >
              Cancel
            </Button>
            <Button
              look="primary"
              disabled={confirmation.state !== 'idle'}
              onClick={() => {
                void confirmation.submit(
                  { intent: 'confirm', body: { version: results.version } },
                  { method: 'POST', encType: 'application/json', action: base },
                );
              }}
            >
              Confirm results
            </Button>
          </>
        }
      >
        <p>
          The finish, the sprints, the climbs and the penalties of this stage all become official
          together. Fans see them as official, and any later change marks them as corrected.
        </p>
        {problem !== null && (
          <Notice kind="error">
            {problem.kind === 'conflict'
              ? 'Someone else changed these results since you opened them. Check them, then confirm again.'
              : problem.message}
          </Notice>
        )}
      </Dialog>
    </div>
  );
}
