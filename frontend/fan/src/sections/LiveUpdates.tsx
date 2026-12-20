import { useEffect, useState } from "react";
import { useMatches, useRevalidator } from "react-router";
import { UpdateNotice } from "~/components/UpdateNotice";
import type { Load } from "~/routes";
import {
  createVersionCheck,
  pollInterval,
  readShownRace,
  readVersion,
} from "~/versionCheck";

type LiveUpdatesProps = { readonly load: Load };

type Stale = {
  /** The version of the page that may be outdated. */
  readonly version: number;
  readonly currentAt: string;
};

/**
 * Keeps the page of a race in progress current while it is visible, and says how old it is
 * when updates stop (UI-7). Reloading keeps the reader's place (UI-6).
 */
export function LiveUpdates({ load }: LiveUpdatesProps) {
  const race = readShownRace(useMatches().at(-1)?.loaderData);
  const { revalidate } = useRevalidator();
  const [stale, setStale] = useState<Stale | null>(null);
  const slug = race?.slug;
  const version = race?.version;
  const isLive = race?.isLive === true;

  useEffect(() => {
    if (slug === undefined || version === undefined || !isLive) {
      return;
    }
    const controller = new AbortController();
    const check = createVersionCheck({
      shownVersion: version,
      loadVersion: async (signal) =>
        readVersion(await load(`/races/${slug}/version`, signal)),
      reload: revalidate,
      onStale: (currentAt) => {
        setStale({ version, currentAt: new Date(currentAt).toISOString() });
      },
      onCurrent: () => {
        setStale(null);
      },
      now: Date.now,
    });

    // A hidden page does not poll. When it is shown again, it checks at once.
    function checkIfVisible(): void {
      if (document.visibilityState === "visible") {
        void check(controller.signal);
      }
    }
    const timer = setInterval(checkIfVisible, pollInterval);
    document.addEventListener("visibilitychange", checkIfVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", checkIfVisible);
    };
  }, [load, revalidate, slug, version, isLive]);

  return isLive && stale !== null && stale.version === version ? (
    <UpdateNotice lastUpdate={stale.currentAt} />
  ) : null;
}
