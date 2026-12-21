import type { LoaderFunctionArgs } from "react-router";
import type {
  RaceSummary,
  RiderListItem,
  SeriesListItem,
  TeamListItem,
} from "~shared/apiTypes";
import { formatShortDays } from "~shared/formatting/dates";
import { loadFromApi } from "~/adminApi";
import type { IconName } from "~/atoms/Icon";
import { formatNames } from "~/labels";
import { isSignedIn } from "~/session";
import {
  prepareItems,
  type DeletionEffect,
  type ListItem,
  type SortOrder,
  type UnrankedItem,
} from "~/listView";

/** A type of item with a list in the workspace. */
export type EntityKind = {
  /** The first part of the address, such as "riders" in /riders/81. */
  readonly path: string;
  /** The name of the address parameter for one item. */
  readonly param: string;
  readonly title: string;
  /** One item, in a sentence: "rider". */
  readonly one: string;
  readonly icon: IconName;
  /** The first is the default. */
  readonly sortOrders: readonly SortOrder[];
};

export const races: EntityKind = {
  path: "races",
  param: "race",
  title: "Races",
  one: "race",
  icon: "flag",
  sortOrders: ["newest", "name", "nameDescending"],
};

export const series: EntityKind = {
  path: "series",
  param: "series",
  title: "Series",
  one: "series",
  icon: "series",
  sortOrders: ["name", "nameDescending", "newest"],
};

export const teams: EntityKind = {
  path: "teams",
  param: "team",
  title: "Teams",
  one: "team",
  icon: "team",
  sortOrders: ["name", "nameDescending", "newest"],
};

export const riders: EntityKind = {
  path: "riders",
  param: "rider",
  title: "Riders",
  one: "rider",
  icon: "rider",
  sortOrders: ["name", "nameDescending", "newest"],
};

/** A list as the workspace shows it, with the record behind each row for its form. */
export type Listed<Item> = {
  readonly items: readonly ListItem[];
  readonly records: ReadonlyMap<string, Item>;
};

const nothingListed: Listed<never> = {
  items: [],
  records: new Map<string, never>(),
};

function toListed<Item>(
  list: readonly Item[],
  toItem: (item: Item) => UnrankedItem,
): Listed<Item> {
  const rows = list.map(toItem);
  return {
    items: prepareItems(rows),
    records: new Map(
      rows.map((row, index) => [row.key, list[index] ?? never()]),
    ),
  };
}

function never(): never {
  throw new Error("A row has no record.");
}

export async function loadRaces({
  request,
}: LoaderFunctionArgs): Promise<Listed<RaceSummary>> {
  if (!(await isSignedIn())) {
    return nothingListed;
  }
  const list = await loadFromApi<RaceSummary[]>("/races", request.signal);
  return toListed(list, toRaceItem);
}

export async function loadSeries({
  request,
}: LoaderFunctionArgs): Promise<Listed<SeriesListItem>> {
  if (!(await isSignedIn())) {
    return nothingListed;
  }
  const list = await loadFromApi<SeriesListItem[]>("/series", request.signal);
  return toListed(list, toSeriesItem);
}

export async function loadTeams({
  request,
}: LoaderFunctionArgs): Promise<Listed<TeamListItem>> {
  if (!(await isSignedIn())) {
    return nothingListed;
  }
  const list = await loadFromApi<TeamListItem[]>("/teams", request.signal);
  return toListed(list, toTeamItem);
}

export async function loadRiders({
  request,
}: LoaderFunctionArgs): Promise<Listed<RiderListItem>> {
  if (!(await isSignedIn())) {
    return nothingListed;
  }
  const list = await loadFromApi<RiderListItem[]>("/riders", request.signal);
  // Loaders may read the clock. Rendering may not, so the age is worked out here.
  const today = new Date().toISOString().slice(0, 10);
  return toListed(list, (rider) => toRiderItem(rider, today));
}

export function toRaceItem(race: RaceSummary): UnrankedItem {
  return {
    key: race.slug,
    title: race.name,
    meta: `${formatNames[race.format]} · ${formatShortDays(race.startDate, race.endDate)}`,
    newness: Date.parse(race.startDate),
    badge: race.isPublished
      ? { kind: "progress", progress: race.progress }
      : { kind: "draft" },
    deletion: race.isPublished
      ? {
          effect:
            "Removed with its stages, start list, results and standings. Its pages leave the fan site.",
          isPublic: true,
        }
      : { effect: "Removed with its stages and start list.", isPublic: false },
  };
}

export function toSeriesItem(item: SeriesListItem): UnrankedItem {
  return {
    key: String(item.id),
    title: item.name,
    meta: countOf(item.raceCount, "race", "races"),
    newness: item.id,
    badge: null,
    deletion: {
      effect:
        item.raceCount === 0
          ? "Removed."
          : item.raceCount === 1
            ? "Removed. Its race is kept, without a series."
            : `Removed. Its ${String(item.raceCount)} races are kept, without a series.`,
      isPublic: item.raceCount > 0,
    },
  };
}

export function toTeamItem(team: TeamListItem): UnrankedItem {
  return {
    key: String(team.id),
    title: team.name,
    meta: [team.code, team.country, countOf(team.riderCount, "rider", "riders")]
      .filter((part) => part !== "")
      .join(" · "),
    newness: team.id,
    badge: null,
    deletion: competitorDeletion(team.isInPublishedRace, "Removed team"),
  };
}

export function toRiderItem(rider: RiderListItem, today: string): UnrankedItem {
  return {
    key: String(rider.id),
    title: rider.name,
    meta: [
      rider.nationality,
      String(ageOn(rider.dateOfBirth, today)),
      rider.teamName ?? "",
    ]
      .filter((part) => part !== "")
      .join(" · "),
    newness: rider.id,
    badge: null,
    deletion: competitorDeletion(rider.isInPublishedRace, "Removed rider"),
  };
}

/** Full years between two calendar days, such as "2000-04-03" and "2026-12-21". */
export function ageOn(dateOfBirth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}

function competitorDeletion(
  isInPublishedRace: boolean,
  anonymousName: string,
): DeletionEffect {
  return isInPublishedRace
    ? {
        effect: `Becomes “${anonymousName}”, with no other details. Results and standings stay the same.`,
        isPublic: true,
      }
    : { effect: "Removed, and taken off draft start lists.", isPublic: false };
}

function countOf(count: number, one: string, many: string): string {
  if (count === 0) {
    return `No ${many}`;
  }
  return `${String(count)} ${count === 1 ? one : many}`;
}
