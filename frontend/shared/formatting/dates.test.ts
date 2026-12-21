import { expect, test } from "vitest";
import {
  formatDay,
  formatDays,
  formatMoment,
  formatShortDays,
  formatStartTime,
  formatWeekday,
} from "~shared/formatting/dates";

test("a calendar day never moves to another day", () => {
  expect(formatDay("2026-07-04")).toBe("4 July 2026");
  expect(formatWeekday("2026-12-20")).toBe("Sun 20 Dec");
});

test("a period repeats only what differs", () => {
  expect(formatDays("2026-12-15", "2026-12-23")).toMatch(
    /^15\s?–\s?23 December 2026$/,
  );
  expect(formatDays("2026-11-08", "2026-11-08")).toBe("8 November 2026");
  expect(formatShortDays("2026-12-15", "2026-12-23")).toMatch(
    /^15\s?–\s?23 Dec 2026$/,
  );
  expect(formatShortDays("2026-11-30", "2026-12-02")).toMatch(
    /^30 Nov\s?–\s?2 Dec 2026$/,
  );
});

test("moments are shown in the viewer's zone", () => {
  const moment = "2026-12-16T19:15:00Z";
  expect(formatStartTime(moment, "Europe/Paris")).toContain("20:15");
  expect(formatMoment(moment, "Asia/Tokyo")).toContain("17 Dec");
});
