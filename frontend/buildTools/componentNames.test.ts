import { describe, expect, it } from "vitest";
import { findComponentProblems } from "./componentNames";

const card = "export function RaceCard() {\n  return null;\n}\n";

describe("findComponentProblems", () => {
  it("accepts one component named like its file", () => {
    expect(
      findComponentProblems([
        { path: "fan/src/components/RaceCard.tsx", source: card },
      ]),
    ).toEqual([]);
  });

  it("rejects the same name in two folders and shows both paths", () => {
    const problems = findComponentProblems([
      { path: "fan/src/atoms/RaceCard.tsx", source: card },
      { path: "fan/src/components/RaceCard.tsx", source: card },
    ]);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(
      "fan/src/atoms/RaceCard.tsx and fan/src/components/RaceCard.tsx",
    );
  });

  it("treats names that differ only in capital letters as the same", () => {
    const problems = findComponentProblems([
      { path: "fan/src/RaceCard.tsx", source: card },
      {
        path: "fan/src/atoms/Racecard.tsx",
        source: "export function Racecard() {}",
      },
    ]);

    expect(problems).toHaveLength(1);
  });

  it("rejects a second component in the same file", () => {
    const source = `${card}\nconst RaceBadge = () => null;\n`;

    expect(
      findComponentProblems([{ path: "fan/src/RaceCard.tsx", source }]),
    ).toHaveLength(1);
  });

  it("rejects a component named differently from its file", () => {
    expect(
      findComponentProblems([{ path: "fan/src/RaceRow.tsx", source: card }]),
    ).toHaveLength(1);
  });

  it("accepts pages and layouts named after their address", () => {
    const page = "export function RiderPage() {\n  return null;\n}\n";
    const layout = "export function PageLayout() {\n  return null;\n}\n";

    expect(
      findComponentProblems([
        { path: "fan/src/pages/races/[race]/riders/[rider].tsx", source: page },
        { path: "fan/src/layouts/index.tsx", source: layout },
      ]),
    ).toEqual([]);
  });

  it("still checks the name and number of components of an address file", () => {
    const problems = findComponentProblems([
      { path: "fan/src/pages/index.tsx", source: card },
      { path: "fan/src/components/RaceCard.tsx", source: card },
      { path: "fan/src/pages/races/[race].tsx", source: "" },
    ]);

    expect(problems).toHaveLength(2);
  });

  it("checks address names only in pages and layouts", () => {
    expect(
      findComponentProblems([
        { path: "fan/src/components/index.tsx", source: card },
      ]),
    ).toHaveLength(1);
  });

  it("ignores test files, entry files and files without components", () => {
    const problems = findComponentProblems([
      { path: "fan/src/RaceCard.test.tsx", source: "" },
      { path: "fan/src/main.tsx", source: "" },
      { path: "fan/src/paths.ts", source: "" },
    ]);

    expect(problems).toEqual([]);
  });
});
