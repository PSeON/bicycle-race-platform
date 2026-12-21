import { describe, expect, it } from "vitest";
import {
  filterItems,
  findRowRange,
  fold,
  prepareItems,
  readSortOrder,
  scrollToCentre,
  scrollToShow,
  sortItems,
  type UnrankedItem,
} from "~/listView";

function item(
  key: string,
  title: string,
  meta: string,
  newness = 0,
): UnrankedItem {
  return {
    key,
    title,
    meta,
    newness,
    badge: null,
    deletion: { effect: "Removed.", isPublic: false },
  };
}

const riders = prepareItems([
  item("1", "Luca Ambühler", "SUI · 28 · Alpenglow Cycling", 1),
  item("2", "Reto Zgraggli", "SUI · 24 · Alpenglow Cycling", 2),
  item("3", "Mateo Quirama", "COL · 27 · Andes Unidos", 3),
  item("4", "Ádám Kovács", "HUN · 22 · Andes Unidos", 3),
]);

const keys = (items: readonly { key: string }[]) => items.map((i) => i.key);

describe("fold", () => {
  it("drops accents and capitals", () => {
    expect(fold("Ádám Ambühler")).toBe("adam ambuhler");
  });
});

describe("filterItems", () => {
  it("keeps everything for an empty query", () => {
    expect(keys(filterItems(riders, "  "))).toEqual(["1", "2", "3", "4"]);
  });

  it("finds names without typing the accents", () => {
    expect(keys(filterItems(riders, "ambuhler"))).toEqual(["1"]);
    expect(keys(filterItems(riders, "ADAM"))).toEqual(["4"]);
  });

  it("needs every word, in the name or the second line", () => {
    expect(keys(filterItems(riders, "andes col"))).toEqual(["3"]);
    expect(keys(filterItems(riders, "sui reto"))).toEqual(["2"]);
    expect(keys(filterItems(riders, "zzz"))).toEqual([]);
  });
});

describe("sortItems", () => {
  it("sorts by name either way, accents aside", () => {
    expect(keys(sortItems(riders, "name"))).toEqual(["4", "1", "3", "2"]);
    expect(keys(sortItems(riders, "nameDescending"))).toEqual([
      "2",
      "3",
      "1",
      "4",
    ]);
  });

  it("puts the newest first, then by name", () => {
    expect(keys(sortItems(riders, "newest"))).toEqual(["4", "3", "2", "1"]);
  });

  it("does not change the list it is given", () => {
    sortItems(riders, "nameDescending");
    expect(keys(riders)).toEqual(["1", "2", "3", "4"]);
  });

  it("sorts numbers in names by value", () => {
    const races = prepareItems([
      item("a", "Stage 10", ""),
      item("b", "Stage 9", ""),
    ]);
    expect(keys(sortItems(races, "name"))).toEqual(["b", "a"]);
  });
});

describe("readSortOrder", () => {
  it("accepts only the orders of the list", () => {
    expect(readSortOrder("newest", ["name", "newest"])).toBe("newest");
    expect(readSortOrder("newest", ["name", "nameDescending"])).toBe("name");
    expect(readSortOrder(null, ["newest", "name"])).toBe("newest");
  });
});

describe("findRowRange", () => {
  it("draws the visible rows and a few more", () => {
    // Rows 10 to 19 are visible.
    expect(findRowRange(560, 560, 1000, 3)).toEqual({ start: 7, end: 23 });
  });

  it("stays inside the list", () => {
    expect(findRowRange(0, 560, 4, 3)).toEqual({ start: 0, end: 4 });
    expect(findRowRange(0, 560, 0, 3)).toEqual({ start: 0, end: 0 });
  });

  it("stays fast and small for very long lists", () => {
    const range = findRowRange(56 * 49_990, 560, 50_000, 3);
    expect(range).toEqual({ start: 49_987, end: 50_000 });
  });
});

describe("scrollToShow", () => {
  it("does not move when the row is visible", () => {
    expect(scrollToShow(3, 0, 560)).toBe(0);
  });

  it("moves up or down just enough", () => {
    expect(scrollToShow(2, 560, 560)).toBe(112);
    expect(scrollToShow(10, 0, 560)).toBe(56);
  });
});

describe("scrollToCentre", () => {
  it("puts the row in the middle, or at the top near the start", () => {
    expect(scrollToCentre(100, 560)).toBe(5348);
    expect(scrollToCentre(1, 560)).toBe(0);
  });
});
