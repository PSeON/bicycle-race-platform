import { expect, test } from 'vitest';
import { createVersionCheck, readShownRace, readVersion, staleAfter } from '~/versionCheck';

type Page = {
  time: number;
  reloads: number;
  /** When the page was last known to be current, if it is marked as stale. */
  staleSince: number | null;
};

/** A check of a page at version 7, with a clock and answers the test controls. */
function createPage(answers: (number | Error)[]) {
  const page: Page = { time: 0, reloads: 0, staleSince: null };
  const check = createVersionCheck({
    shownVersion: 7,
    loadVersion: () => {
      const answer = answers.shift() ?? new Error('No answer.');
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
    reload: () => {
      page.reloads += 1;
      return Promise.resolve();
    },
    onStale: currentAt => {
      page.staleSince = currentAt;
    },
    onCurrent: () => {
      page.staleSince = null;
    },
    now: () => page.time,
  });
  const signal = new AbortController().signal;
  return Object.assign(page, { check: () => check(signal) });
}

test('the page reloads only when the version changes', async () => {
  const page = createPage([7, 7, 8]);
  await page.check();
  await page.check();
  expect(page.reloads).toBe(0);
  await page.check();
  expect(page.reloads).toBe(1);
  expect(page.staleSince).toBeNull();
});

test('failed requests mark the page as stale only after a while', async () => {
  const page = createPage([7, new Error(), new Error(), new Error()]);
  page.time = 1000;
  await page.check();
  page.time += staleAfter - 1;
  await page.check();
  expect(page.staleSince).toBeNull();
  page.time += 1;
  await page.check();
  // The age shown is that of the last moment the page was known to be current.
  expect(page.staleSince).toBe(1000);
});

test('a successful request removes the stale mark', async () => {
  const page = createPage([new Error(), 7]);
  page.time = staleAfter;
  await page.check();
  expect(page.staleSince).toBe(0);
  await page.check();
  expect(page.staleSince).toBeNull();
});

test('a newer version that does not load marks the page as stale', async () => {
  const page = createPage([8, 8, 8]);
  page.time = 5000;
  await page.check();
  page.time += staleAfter - 1;
  await page.check();
  expect(page.staleSince).toBeNull();
  page.time += 1;
  await page.check();
  // Each poll tries to load the newer data again.
  expect(page.reloads).toBe(3);
  expect(page.staleSince).toBe(0);
});

test('a page shown again after a long time is not marked stale while it reloads', async () => {
  const page = createPage([8]);
  page.time = staleAfter * 10;
  await page.check();
  expect(page.reloads).toBe(1);
  expect(page.staleSince).toBeNull();
});

test('a slow request does not overlap with the next poll', async () => {
  const { promise, resolve } = Promise.withResolvers<number>();
  let loads = 0;
  let checks = 0;
  const check = createVersionCheck({
    shownVersion: 7,
    loadVersion: () => {
      loads += 1;
      return promise;
    },
    reload: () => Promise.resolve(),
    onStale: () => {
      checks += 1;
    },
    onCurrent: () => {
      checks += 1;
    },
    now: () => 0,
  });
  const signal = new AbortController().signal;
  const first = check(signal);
  await check(signal);
  resolve(7);
  await first;
  expect(loads).toBe(1);
  expect(checks).toBe(1);
});

test('the race and its version are read from any page of a race', () => {
  const race = { slug: 'tour', version: 3, progress: 'in progress' };
  expect(readShownRace({ race, stage: {} })).toEqual({
    slug: 'tour',
    version: 3,
    canChange: true,
  });
  expect(readShownRace({ race: { ...race, progress: 'upcoming' } })?.canChange).toBe(true);
  expect(readShownRace({ race: { ...race, progress: 'finished' } })).toEqual({
    slug: 'tour',
    version: 3,
    canChange: false,
  });
  // The list of races has no single race.
  expect(readShownRace([{ slug: 'tour' }])).toBeNull();
  expect(readShownRace(undefined)).toBeNull();
});

test('a version answer must contain a number', () => {
  expect(readVersion({ version: 12 })).toBe(12);
  expect(() => readVersion({ version: '12' })).toThrow();
  expect(() => readVersion(null)).toThrow();
});
