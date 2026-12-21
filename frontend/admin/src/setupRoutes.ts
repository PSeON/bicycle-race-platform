import { redirect, type ActionFunction, type LoaderFunctionArgs, type Params } from 'react-router';
import type {
  AccountOutput,
  RaceOutput,
  RiderListItem,
  ScoringDefaults,
  SeriesListItem,
  TeamListItem,
} from '~shared/apiTypes';
import { callApi, loadFromApi, type ApiResult } from '~/adminApi';
import { canManageRaces } from '~/permissions';
import { isSignedIn, signedInRole } from '~/session';

/** A request from a form that does one of several things, such as publishing a race. */
export type Command = {
  readonly intent: string;
  readonly body?: unknown;
  /** The number of the stage it is about. */
  readonly stage?: number;
};

export function readCommand(value: unknown): Command {
  if (typeof value === 'object' && value !== null && 'intent' in value) {
    const { intent } = value;
    if (typeof intent === 'string') {
      return {
        intent,
        body: 'body' in value ? value.body : undefined,
        ...('stage' in value && typeof value.stage === 'number' && { stage: value.stage }),
      };
    }
  }
  throw new Error('The form sent no intent.');
}

function readParam(params: Params, name: string): string {
  const value = params[name];
  if (value === undefined) {
    throw new Error(`The address has no ${name}.`);
  }
  return encodeURIComponent(value);
}

/** Choices that only organisers may load. A commissaire gets none, and never sees the form. */
async function loadChoices<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const role = await signedInRole();
  if (role === null || !canManageRaces(role)) {
    return [];
  }
  const result = await callApi<T[]>('GET', path, { signal });
  return result.ok ? result.data : [];
}

export function loadSeriesChoices({ request }: LoaderFunctionArgs): Promise<SeriesListItem[]> {
  return loadChoices('/series', request.signal);
}

export type RaceChoices = {
  readonly series: readonly SeriesListItem[];
  readonly accounts: readonly AccountOutput[];
};

export async function loadRaceChoices({ request }: LoaderFunctionArgs): Promise<RaceChoices> {
  const [series, accounts] = await Promise.all([
    loadChoices<SeriesListItem>('/series', request.signal),
    loadChoices<AccountOutput>('/users', request.signal),
  ]);
  return { series, accounts };
}

export type Competitors = {
  readonly teams: readonly TeamListItem[];
  readonly riders: readonly RiderListItem[];
};

export async function loadCompetitors({ request }: LoaderFunctionArgs): Promise<Competitors> {
  const [teams, riders] = await Promise.all([
    loadChoices<TeamListItem>('/teams', request.signal),
    loadChoices<RiderListItem>('/riders', request.signal),
  ]);
  return { teams, riders };
}

export async function loadScoringDefaults({
  request,
}: LoaderFunctionArgs): Promise<ScoringDefaults | Response> {
  if (!(await isSignedIn())) {
    return redirect('/sign-in');
  }
  return loadFromApi<ScoringDefaults>('/scoring-defaults', request.signal);
}

export const createRace: ActionFunction = async ({ request }) => {
  const result = await callApi<RaceOutput>('POST', '/races', {
    body: await request.json(),
    signal: request.signal,
  });
  return result.ok ? redirect(`/races/${encodeURIComponent(result.data.slug)}`) : result;
};

/** Changes the details of a race, publishes it, or moves it or one of its stages on. */
export const changeRace: ActionFunction = async ({
  request,
  params,
}): Promise<ApiResult<RaceOutput> | Response> => {
  const race = `/races/${readParam(params, 'race')}`;
  const command = readCommand(await request.json());
  const { signal } = request;
  switch (command.intent) {
    case 'save': {
      const result = await callApi<RaceOutput>('PATCH', race, {
        body: command.body,
        signal,
      });
      // A new name gives the race a new address.
      if (result.ok && encodeURIComponent(result.data.slug) !== readParam(params, 'race')) {
        return redirect(`/races/${encodeURIComponent(result.data.slug)}`);
      }
      return result;
    }
    case 'saveStartList':
      return callApi('PUT', `${race}/start-list`, {
        body: command.body,
        signal,
      });
    case 'setCommissaires':
      return callApi('PUT', `${race}/commissaires`, { body: command.body, signal });
    case 'setOwner':
      return callApi('PUT', `${race}/owner`, { body: command.body, signal });
    case 'publish':
    case 'finish':
    case 'cancel':
      return callApi('POST', `${race}/${command.intent}`, { signal });
    case 'startStage':
    case 'finishStage':
    case 'cancelStage': {
      const action = command.intent.replace('Stage', '');
      return callApi('POST', `${race}/stages/${String(command.stage)}/${action}`, { signal });
    }
    default:
      throw new Error(`Unknown intent ${command.intent}`);
  }
};

export const createStage: ActionFunction = async ({ request, params }) => {
  const race = readParam(params, 'race');
  const result = await callApi<RaceOutput>('POST', `/races/${race}/stages`, {
    body: await request.json(),
    signal: request.signal,
  });
  return result.ok ? redirect(`/races/${race}/stages`) : result;
};

export const changeStage: ActionFunction = async ({ request, params }) => {
  const race = readParam(params, 'race');
  const stage = `/stages/${readParam(params, 'stage')}`;
  const command = readCommand(await request.json());
  if (command.intent === 'delete') {
    const result = await callApi<RaceOutput>('DELETE', stage, {
      signal: request.signal,
    });
    return result.ok ? redirect(`/races/${race}/stages`) : result;
  }
  return callApi<RaceOutput>('PUT', stage, {
    body: command.body,
    signal: request.signal,
  });
};

/** Changes an account, or gives it a new first password. */
export const changeUser: ActionFunction = async ({ request, params }) => {
  const user = `/users/${readParam(params, 'account')}`;
  const { intent, body } = readCommand(await request.json());
  const { signal } = request;
  return intent === 'resetPassword'
    ? callApi<AccountOutput>('PUT', `${user}/password`, { body, signal })
    : callApi<AccountOutput>('PATCH', user, { body, signal });
};

/** Creates or changes a team, rider, series or user. A new one opens at its own address. */
function saveRecord(
  path: string,
  param: string,
  changeMethod: 'PUT' | 'PATCH',
): { readonly create: ActionFunction; readonly change: ActionFunction } {
  return {
    create: async ({ request }) => {
      const result = await callApi<{ readonly id: number }>('POST', `/${path}`, {
        body: await request.json(),
        signal: request.signal,
      });
      return result.ok ? redirect(`/${path}/${String(result.data.id)}`) : result;
    },
    change: async ({ request, params }) =>
      callApi<{ readonly id: number }>(changeMethod, `/${path}/${readParam(params, param)}`, {
        body: await request.json(),
        signal: request.signal,
      }),
  };
}

export const teamActions = saveRecord('teams', 'team', 'PUT');
export const riderActions = saveRecord('riders', 'rider', 'PUT');
export const { create: createUser } = saveRecord('users', 'account', 'PATCH');
export const seriesActions = saveRecord('series', 'series', 'PATCH');
