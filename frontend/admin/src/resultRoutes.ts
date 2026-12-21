import { redirect, type ActionFunction, type LoaderFunctionArgs, type Params } from 'react-router';
import type { RaceOutput, ResultsOutput, StageOutput } from '~shared/apiTypes';
import { callApi, loadFromApi, type ApiResult } from '~/adminApi';
import { isSignedIn } from '~/session';
import { readCommand } from '~/setupRoutes';
import type { StageRiders } from '~/startList';

/** The ids of routes whose data the pages below them read. */
export const raceRoute = 'race';
export const stageResultsRoute = 'stageResults';

/** What every results page gets from the stage around it. */
export type StageResultsContext = {
  readonly race: RaceOutput;
  readonly stage: StageOutput;
  readonly results: ResultsOutput;
  readonly riders: StageRiders;
  /** Why the results cannot be changed here, or null if they can. */
  readonly readOnlyReason: string | null;
};

function readParam(params: Params, name: string): string {
  const value = params[name];
  if (value === undefined) {
    throw new Error(`The address has no ${name}.`);
  }
  return encodeURIComponent(value);
}

function stagePath(params: Params): string {
  return `/races/${readParam(params, 'race')}/stages/${readParam(params, 'stage')}`;
}

function resultsPath(params: Params): string {
  return `${stagePath(params)}/results`;
}

export async function loadRace({
  request,
  params,
}: LoaderFunctionArgs): Promise<RaceOutput | Response> {
  if (!(await isSignedIn())) {
    return redirect('/sign-in');
  }
  return loadFromApi<RaceOutput>(`/races/${readParam(params, 'race')}`, request.signal);
}

export async function loadStageResults({
  request,
  params,
}: LoaderFunctionArgs): Promise<ResultsOutput | Response> {
  if (!(await isSignedIn())) {
    return redirect('/sign-in');
  }
  return loadFromApi<ResultsOutput>(resultsPath(params), request.signal);
}

/** Saves one section of the results, replacing what was saved before. */
function saveSection(section: (params: Params) => string): ActionFunction {
  return async ({ request, params }): Promise<ApiResult<ResultsOutput>> => {
    const body: unknown = await request.json();
    return callApi<ResultsOutput>('PUT', `${resultsPath(params)}/${section(params)}`, {
      body,
      signal: request.signal,
    });
  };
}

export const saveFinish = saveSection(() => 'finish');
export const saveWithdrawals = saveSection(() => 'withdrawals');
export const savePenalties = saveSection(() => 'penalties');
export const savePassages = saveSection(params => `location-${readParam(params, 'location')}`);

/** Confirms the results of a stage, if they are still the version the user saw, or simulates it. */
export const changeStageResults: ActionFunction = async ({
  request,
  params,
}): Promise<ApiResult<ResultsOutput>> => {
  const { signal } = request;
  const { intent, body } = readCommand(await request.json());
  switch (intent) {
    case 'confirm':
      return callApi<ResultsOutput>('POST', `${resultsPath(params)}/confirm`, { body, signal });
    case 'simulate':
      return callApi<ResultsOutput>('POST', `${stagePath(params)}/simulation`, { signal });
    default:
      throw new Error(`Unknown intent ${intent}`);
  }
};
