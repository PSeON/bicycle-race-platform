import { describe, expect, it } from "vitest";
import { findComponentProblems } from "./componentNames";

const card = "export function RaceCard() {\n  return null;\n}\n";

describe("findComponentProblems", () => {
  it("accepts one component named like its file", () => {
    expect(
      findComponentProblems([
        { path: "fan/RaceCard/RaceCard.tsx", source: card },
      ]),
    ).toEqual([]);
  });

  it("rejects the same name in two folders and shows both paths", () => {
    const problems = findComponentProblems([
      { path: "fan/RaceCard.tsx", source: card },
      { path: "admin/setup/RaceCard.tsx", source: card },
    ]);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(
      "fan/RaceCard.tsx and admin/setup/RaceCard.tsx",
    );
  });

  it("treats names that differ only in capital letters as the same", () => {
    const problems = findComponentProblems([
      { path: "fan/RaceCard.tsx", source: card },
      { path: "admin/Racecard.tsx", source: "export function Racecard() {}" },
    ]);

    expect(problems).toHaveLength(1);
  });

  it("rejects a second component in the same file", () => {
    const source = `${card}\nconst RaceBadge = () => null;\n`;

    expect(
      findComponentProblems([{ path: "fan/RaceCard.tsx", source }]),
    ).toHaveLength(1);
  });

  it("rejects a component named differently from its file", () => {
    expect(
      findComponentProblems([{ path: "fan/RaceRow.tsx", source: card }]),
    ).toHaveLength(1);
  });

  it("ignores test files, entry files and files without components", () => {
    const problems = findComponentProblems([
      { path: "fan/RaceCard.test.tsx", source: "" },
      { path: "fan/main.tsx", source: "" },
      { path: "admin/main.tsx", source: "" },
      { path: "shared/classNames.ts", source: "" },
    ]);

    expect(problems).toEqual([]);
  });
});
