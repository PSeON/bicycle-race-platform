import { expect, it } from "vitest";
import { classNames } from "~shared/classNames";

it("joins class names and skips empty values", () => {
  expect(classNames("FeatureCard-title", false, undefined, "m-noEyebrow")).toBe(
    "FeatureCard-title m-noEyebrow",
  );
});
