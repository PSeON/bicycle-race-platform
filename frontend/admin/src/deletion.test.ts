import { describe, expect, it } from "vitest";
import {
  confirmationWord,
  deletedText,
  isConfirmed,
  isPlainSuccess,
} from "~/deletion";
import { races, riders, series } from "~/entityKinds";
import type { ListItem } from "~/listView";

function item(title: string, isPublic: boolean): ListItem {
  return {
    key: title,
    title,
    meta: "",
    searchText: title,
    newness: 0,
    nameRank: 0,
    badge: null,
    deletion: { effect: "Removed.", isPublic },
  };
}

describe("confirmationWord", () => {
  it("asks for nothing when fans see none of the items", () => {
    expect(confirmationWord([item("A", false), item("B", false)])).toBeNull();
  });

  it("asks for the name of a single public item", () => {
    expect(confirmationWord([item("Tour of Example", true)])).toBe(
      "Tour of Example",
    );
  });

  it("asks for the number when several are selected and one is public", () => {
    expect(
      confirmationWord([item("A", false), item("B", true), item("C", false)]),
    ).toBe("3");
  });
});

describe("isConfirmed", () => {
  it("ignores case and surrounding spaces", () => {
    expect(isConfirmed("  tour of example ", "Tour of Example")).toBe(true);
  });

  it("refuses part of the name", () => {
    expect(isConfirmed("Tour", "Tour of Example")).toBe(false);
  });

  it("needs nothing typed when there is no word", () => {
    expect(isConfirmed("", null)).toBe(true);
  });
});

describe("isPlainSuccess", () => {
  const empty = { deleted: ["a"], gone: [], failed: [], alsoDeleted: [] };

  it("is true when everything went as asked", () => {
    expect(isPlainSuccess(empty)).toBe(true);
  });

  it("is false when riders went with the race, or one failed", () => {
    expect(isPlainSuccess({ ...empty, alsoDeleted: ["Rider"] })).toBe(false);
    expect(
      isPlainSuccess({ ...empty, failed: [{ key: "b", message: "No." }] }),
    ).toBe(false);
  });
});

describe("deletedText", () => {
  it("names a single item", () => {
    expect(deletedText(1, races, "Harbour Classic")).toBe(
      "Deleted the race Harbour Classic.",
    );
  });

  it("counts several", () => {
    expect(deletedText(3, riders, undefined)).toBe("Deleted 3 riders.");
    expect(deletedText(2, series, undefined)).toBe("Deleted 2 series.");
  });
});
