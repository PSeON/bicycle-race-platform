import type { Progress } from "~shared/apiTypes";

/** What a row shows at its end: whether fans see the item yet, or how far its race is. */
export type ListBadge =
  | { readonly kind: "draft" }
  | { readonly kind: "progress"; readonly progress: Progress };

/** One row of the list of an entity type, made by the route's loader. */
export type ListItem = {
  /** The item's part of the address, such as a race's slug or a rider's id. */
  readonly key: string;
  readonly title: string;
  /** The second line, such as "SUI · 28 · Alpenglow Cycling". */
  readonly meta: string;
  /** The title and second line in the form the filter compares. */
  readonly searchText: string;
  /** Larger is newer. */
  readonly newness: number;
  /** The place in alphabetical order. Comparing numbers keeps sorting fast in long lists. */
  readonly nameRank: number;
  readonly badge: ListBadge | null;
  /** What deleting the item does, for the confirmation (UI-12). */
  readonly deletion: DeletionEffect;
};

export type DeletionEffect = {
  /** One sentence, such as "Removed, and taken off draft start lists." */
  readonly effect: string;
  /** Fans can see it now, so deleting it asks to type a confirmation. */
  readonly isPublic: boolean;
};

export type UnrankedItem = Omit<ListItem, "nameRank" | "searchText">;

export type SortOrder = "name" | "nameDescending" | "newest";

export const sortNames: Readonly<Record<SortOrder, string>> = {
  name: "Name A–Z",
  nameDescending: "Name Z–A",
  newest: "Newest first",
};

/** The height of every row in pixels, the same as --size-list-row. */
export const rowHeight = 56;

const collator = new Intl.Collator("en-GB", {
  sensitivity: "base",
  numeric: true,
});

/** Lower case without accents, so "ambuhler" finds "Ambühler". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Adds what filtering and sorting need, once, when the list is loaded. */
export function prepareItems(items: readonly UnrankedItem[]): ListItem[] {
  const byName = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => collator.compare(a.item.title, b.item.title));
  const ranks = new Array<number>(items.length);
  byName.forEach(({ index }, rank) => {
    ranks[index] = rank;
  });
  return items.map((item, index) => ({
    ...item,
    searchText: fold(`${item.title} ${item.meta}`),
    nameRank: ranks[index] ?? 0,
  }));
}

/** The items that contain every word of the query, in the title or the second line. */
export function filterItems(
  items: readonly ListItem[],
  query: string,
): readonly ListItem[] {
  const words = fold(query)
    .split(/\s+/)
    .filter((word) => word !== "");
  if (words.length === 0) {
    return items;
  }
  return items.filter((item) =>
    words.every((word) => item.searchText.includes(word)),
  );
}

export function sortItems(
  items: readonly ListItem[],
  order: SortOrder,
): ListItem[] {
  const sorted = [...items];
  switch (order) {
    case "name":
      return sorted.sort((a, b) => a.nameRank - b.nameRank);
    case "nameDescending":
      return sorted.sort((a, b) => b.nameRank - a.nameRank);
    case "newest":
      return sorted.sort(
        (a, b) => b.newness - a.newness || a.nameRank - b.nameRank,
      );
    default: {
      const unknown: never = order;
      throw new Error(`Unknown sort order ${String(unknown)}`);
    }
  }
}

/** The sort order in the address, or the first allowed one. */
export function readSortOrder(
  value: string | null,
  allowed: readonly SortOrder[],
): SortOrder {
  const found = allowed.find((order) => order === value);
  return found ?? allowed[0] ?? "name";
}

/** The rows to draw: the visible ones, and a few more on each side for smooth scrolling. */
export function findRowRange(
  scrollTop: number,
  viewportHeight: number,
  count: number,
  extra = 6,
): { readonly start: number; readonly end: number } {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - extra);
  const end = Math.min(
    count,
    Math.ceil((scrollTop + viewportHeight) / rowHeight) + extra,
  );
  return { start, end: Math.max(start, end) };
}

/** The scroll position that shows a whole row, moving as little as possible. */
export function scrollToShow(
  index: number,
  scrollTop: number,
  viewportHeight: number,
): number {
  const top = index * rowHeight;
  if (top < scrollTop) {
    return top;
  }
  if (top + rowHeight > scrollTop + viewportHeight) {
    return Math.max(0, top + rowHeight - viewportHeight);
  }
  return scrollTop;
}

/** The scroll position that puts a row in the middle, for the item open when the list appears. */
export function scrollToCentre(index: number, viewportHeight: number): number {
  return Math.max(0, index * rowHeight - (viewportHeight - rowHeight) / 2);
}
