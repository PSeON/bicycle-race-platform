import { expect, test } from "vitest";
import type { RiderLink } from "~shared/apiTypes";
import { toFinishRows, toStandingsRows } from "~/components/rankingRows";

const rider: RiderLink = {
  slug: "a",
  name: "A",
  nationality: "SUI",
  startNumber: 1,
  team: { slug: "t", name: "T", code: "TTT" },
};

test("the winner has a time and everyone else a gap, even in the same group", () => {
  const rows = toFinishRows([
    { position: 1, rider, time: 18000, gap: 0, hundredths: null },
    { position: 2, rider, time: 18000, gap: 0, hundredths: null },
    { position: 3, rider, time: 18005, gap: 5, hundredths: null },
  ]);

  expect(rows.map((row) => row.value)).toEqual(["5:00:00", "+0:00", "+0:05"]);
  expect(rows[0]).not.toHaveProperty("detail");
});

test("a time trial shows exact times", () => {
  const [row] = toFinishRows([
    { position: 1, rider, time: 1753, gap: 0, hundredths: 4 },
  ]);

  expect(row?.detail).toBe("29:13.04");
});

test("points are shown as they are", () => {
  const rows = toStandingsRows("points", [
    { rank: 1, rider, score: 156, gap: 0, movement: 0 },
    { rank: 2, rider, score: 139, gap: 17, movement: null },
  ]);

  expect(rows.map((row) => row.value)).toEqual(["156", "139"]);
  expect(rows.map((row) => row.movement)).toEqual([0, null]);
});

test("after the first stage there is no movement", () => {
  const [row] = toStandingsRows("general", [
    { rank: 1, rider, score: 11984, gap: 0, movement: null },
  ]);

  expect(row).not.toHaveProperty("movement");
});
