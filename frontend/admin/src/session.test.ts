import { expect, test } from "vitest";
import { findSafeNext } from "~/session";

test.each([
  ["/races/tour-2026", "/races/tour-2026"],
  ["/riders?filter=marsh", "/riders?filter=marsh"],
  ["//evil.example", "/"],
  ["/\\evil.example", "/"],
  ["https://evil.example", "/"],
  ["races", "/"],
])("after signing in, %s opens %s", (next, expected) => {
  expect(findSafeNext(next)).toBe(expected);
});
