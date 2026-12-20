import { expect, test } from "vitest";
import { formatGap, formatTime } from "~shared/formatting/raceTime";

test("a race time shows hours only when there are some", () => {
  expect(formatTime(16199)).toBe("4:29:59");
  expect(formatTime(3600)).toBe("1:00:00");
  expect(formatTime(1753)).toBe("29:13");
  expect(formatTime(5)).toBe("0:05");
});

test("a time trial also shows hundredths, including zero", () => {
  expect(formatTime(1753, 7)).toBe("29:13.07");
  expect(formatTime(1753, 0)).toBe("29:13.00");
  expect(formatTime(1753, null)).toBe("29:13");
});

test("a gap is marked with a plus", () => {
  expect(formatGap(42)).toBe("+0:42");
  expect(formatGap(3725)).toBe("+1:02:05");
  expect(formatGap(0)).toBe("+0:00");
});
