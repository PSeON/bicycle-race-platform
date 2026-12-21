import { afterEach, expect, test, vi } from 'vitest';
import { callApi, UnexpectedAnswerError } from '~/adminApi';
import { reportSignedIn, signInNeeded } from '~/signIn';

function answer(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubAnswers(...answers: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const one of answers) {
    fetch.mockResolvedValueOnce(one);
  }
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('sends JSON to the administration API and returns the answer', async () => {
  const fetch = stubAnswers(answer(201, { id: 7 }));

  const result = await callApi('POST', '/teams', {
    body: { name: 'Polderwind' },
  });

  expect(result).toEqual({ ok: true, data: { id: 7 } });
  expect(fetch).toHaveBeenCalledWith('/api/admin/teams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"name":"Polderwind"}',
  });
});

test('returns invalid fields by their path', async () => {
  stubAnswers(
    answer(422, {
      code: 'invalid_input',
      message: 'Some values need attention.',
      fields: [
        {
          path: 'teams.0.riders.1.startNumber',
          message: 'Number 7 is already used.',
        },
      ],
    }),
  );

  const result = await callApi('PUT', '/races/x/start-list', { body: {} });

  expect(result).toEqual({
    ok: false,
    problem: {
      kind: 'invalid',
      message: 'Some values need attention.',
      fields: { 'teams.0.riders.1.startNumber': 'Number 7 is already used.' },
    },
  });
});

test('tells a version conflict apart from a wrong status', async () => {
  stubAnswers(
    answer(409, {
      code: 'version_conflict',
      message: 'Someone else changed it.',
      fields: [],
    }),
    answer(409, {
      code: 'wrong_status',
      message: 'The stage has not started.',
      fields: [],
    }),
  );

  const first = await callApi('PUT', '/a');
  const second = await callApi('PUT', '/b');

  expect(first.ok ? null : first.problem.kind).toBe('conflict');
  expect(second.ok ? null : second.problem.kind).toBe('wrongStatus');
});

test('throws on answers the app cannot handle', async () => {
  stubAnswers(new Response('Bad gateway', { status: 502 }));

  await expect(callApi('GET', '/races')).rejects.toThrow(UnexpectedAnswerError);
});

test('waits for a new sign-in after the session expired, then sends the request again', async () => {
  const fetch = stubAnswers(
    answer(401, {
      code: 'not_signed_in',
      message: 'Sign in first.',
      fields: [],
    }),
    answer(200, { saved: true }),
  );

  const pending = callApi('PUT', '/stages/4', { body: { km: 12 } });
  await vi.waitFor(() => {
    expect(signInNeeded.get()).toBe(true);
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  reportSignedIn();

  await expect(pending).resolves.toEqual({ ok: true, data: { saved: true } });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(signInNeeded.get()).toBe(false);
});

test('reports an expired session when asked to, for signing in itself', async () => {
  stubAnswers(
    answer(401, {
      code: 'not_signed_in',
      message: 'Sign in first.',
      fields: [],
    }),
  );

  const result = await callApi('GET', '/session', { whenSignedOut: 'report' });

  expect(result.ok ? null : result.problem.kind).toBe('notSignedIn');
  expect(signInNeeded.get()).toBe(false);
});

test('stops waiting for a sign-in when the request is cancelled', async () => {
  stubAnswers(
    answer(401, {
      code: 'not_signed_in',
      message: 'Sign in first.',
      fields: [],
    }),
  );
  const controller = new AbortController();

  const pending = callApi('GET', '/races', { signal: controller.signal });
  await vi.waitFor(() => {
    expect(signInNeeded.get()).toBe(true);
  });
  controller.abort(new Error('Left the page.'));

  await expect(pending).rejects.toThrow('Left the page.');
  reportSignedIn();
});
