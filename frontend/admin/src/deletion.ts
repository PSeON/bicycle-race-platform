import type { ActionFunction } from "react-router";
import { callApi } from "~/adminApi";
import type { RaceDeletionOutput } from "~shared/apiTypes";
import type { EntityKind } from "~/entityKinds";
import type { ListItem } from "~/listView";

/** What a list's action did with the ticked items. */
export type DeletionReport = {
  readonly deleted: readonly string[];
  /** Someone else had deleted them first. */
  readonly gone: readonly string[];
  readonly failed: readonly {
    readonly key: string;
    readonly message: string;
  }[];
  /** Teams and riders that went with a race, by name. */
  readonly alsoDeleted: readonly string[];
};

type DeletionRequest = {
  readonly keys: readonly string[];
  readonly withCompetitors: boolean;
};

/**
 * Deletes the ticked items of a list one at a time, each in its own request, so that one failure
 * leaves the others deleted, and says what happened to each.
 */
export function deleteItems(kind: EntityKind): ActionFunction {
  return async ({ request }): Promise<DeletionReport> => {
    const { keys, withCompetitors } = readRequest(await request.json());
    const deleted: string[] = [];
    const gone: string[] = [];
    const failed: { key: string; message: string }[] = [];
    const alsoDeleted: string[] = [];
    const query = withCompetitors ? "?withCompetitors=true" : "";
    for (const key of keys) {
      const result = await callApi<RaceDeletionOutput | undefined>(
        "DELETE",
        `/${kind.path}/${encodeURIComponent(key)}${query}`,
        { signal: request.signal },
      );
      if (result.ok) {
        deleted.push(key);
        if (result.data !== undefined && "deletedCompetitors" in result.data) {
          alsoDeleted.push(...result.data.deletedCompetitors);
        }
      } else if (result.problem.kind === "notFound") {
        gone.push(key);
      } else {
        failed.push({ key, message: result.problem.message });
      }
    }
    return { deleted, gone, failed, alsoDeleted };
  };
}

function readRequest(body: unknown): DeletionRequest {
  if (
    typeof body === "object" &&
    body !== null &&
    "keys" in body &&
    Array.isArray(body.keys)
  ) {
    return {
      keys: body.keys.filter((key) => typeof key === "string"),
      withCompetitors:
        "withCompetitors" in body && body.withCompetitors === true,
    };
  }
  throw new Error("The form sent no items to delete.");
}

/**
 * What to type before deleting items that fans can see: the name of one item, or the number of
 * several. Null when nothing is public, so the button alone is enough.
 */
export function confirmationWord(items: readonly ListItem[]): string | null {
  if (!items.some((item) => item.deletion.isPublic)) {
    return null;
  }
  const [only] = items;
  return items.length === 1 && only !== undefined
    ? only.title
    : String(items.length);
}

/** Whether what was typed matches, ignoring case and spaces around it. */
export function isConfirmed(typed: string, word: string | null): boolean {
  return word === null || typed.trim().toLowerCase() === word.toLowerCase();
}

/** Nothing to explain: every item was deleted and nothing else went with them. */
export function isPlainSuccess(report: DeletionReport): boolean {
  return (
    report.gone.length === 0 &&
    report.failed.length === 0 &&
    report.alsoDeleted.length === 0
  );
}

/** "Deleted 3 races." or "Deleted the race Tour of Example." */
export function deletedText(
  count: number,
  kind: EntityKind,
  title: string | undefined,
): string {
  if (count === 1 && title !== undefined) {
    return `Deleted the ${kind.one} ${title}.`;
  }
  return `Deleted ${String(count)} ${count === 1 ? kind.one : kind.title.toLowerCase()}.`;
}
