import type { RaceHeader } from '~shared/apiTypes';

/** How often an open page of a race that is not over asks for the race version. */
export const pollInterval = 5000;

/**
 * A page that may be older than this says so. Saved results should reach open pages within
 * 10 seconds (PRF-2), so after that the reader cannot trust it to be current.
 */
export const staleAfter = 10_000;

export type VersionCheckOptions = {
  /** The version of the data on the page. */
  readonly shownVersion: number;
  readonly loadVersion: (signal: AbortSignal) => Promise<number>;
  /** Loads the data of the page again. */
  readonly reload: () => Promise<void>;
  /** The page may be outdated. It was last known to be current at this time. */
  readonly onStale: (currentAt: number) => void;
  /** The page is known to be current. */
  readonly onCurrent: () => void;
  readonly now: () => number;
};

/**
 * Creates the check that runs on every poll. It reloads the page's data when the race has a
 * newer version, and reports when the page may be outdated, either because the version could
 * not be loaded or because loading the newer data keeps failing (UI-7).
 */
export function createVersionCheck(
  options: VersionCheckOptions,
): (signal: AbortSignal) => Promise<void> {
  let currentAt = options.now();
  let newerSince: number | null = null;
  let isChecking = false;

  function reportIfStale(since: number): void {
    if (options.now() - since >= staleAfter) {
      options.onStale(currentAt);
    }
  }

  return async signal => {
    // A slow answer must not overlap with the next poll.
    if (isChecking) {
      return;
    }
    isChecking = true;
    try {
      const latest = await options.loadVersion(signal);
      if (latest === options.shownVersion) {
        currentAt = options.now();
        newerSince = null;
        options.onCurrent();
        return;
      }
      newerSince ??= options.now();
      void options.reload();
      reportIfStale(newerSince);
    } catch {
      if (!signal.aborted) {
        reportIfStale(currentAt);
      }
    } finally {
      isChecking = false;
    }
  };
}

/** Reads the answer of `GET /races/{race}/version`. */
export function readVersion(answer: unknown): number {
  if (
    typeof answer === 'object' &&
    answer !== null &&
    'version' in answer &&
    typeof answer.version === 'number'
  ) {
    return answer.version;
  }
  throw new Error('The answer has no version.');
}

export type ShownRace = Pick<RaceHeader, 'slug' | 'version'> & {
  /** An upcoming race counts too, so that an open page notices its start. */
  readonly canChange: boolean;
};

/** Finds the race in the data of a page. Every page of a race has it, the list of races does not. */
export function readShownRace(pageData: unknown): ShownRace | null {
  if (typeof pageData !== 'object' || pageData === null || !('race' in pageData)) {
    return null;
  }
  const { race } = pageData;
  if (
    typeof race !== 'object' ||
    race === null ||
    !('slug' in race) ||
    !('version' in race) ||
    !('progress' in race)
  ) {
    return null;
  }
  const { slug, version, progress } = race;
  if (typeof slug !== 'string' || typeof version !== 'number') {
    return null;
  }
  return { slug, version, canChange: progress === 'upcoming' || progress === 'in progress' };
}
