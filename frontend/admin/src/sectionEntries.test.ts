import { describe, expect, it } from "vitest";
import {
  describePassages,
  draftFromPassages,
  passagesReducer,
  passagesToSave,
} from "~/passagesEntry";
import {
  describePenalties,
  draftFromPenalties,
  penaltiesReducer,
  penaltiesToSave,
} from "~/penaltiesEntry";
import type { StageRiders } from "~/startList";
import {
  describeWithdrawals,
  withdrawalsReducer,
  withdrawalsToSave,
  type WithdrawalsDraft,
} from "~/withdrawalsEntry";

const riders: StageRiders = {
  byNumber: new Map(
    [11, 21, 31].map((startNumber) => [
      startNumber,
      { startNumber, name: `Rider ${String(startNumber)}`, team: "Team" },
    ]),
  ),
  inRace: new Set([11, 21, 31]),
};

describe("passages", () => {
  it("send the riders in the order typed", () => {
    let draft = draftFromPassages([21]);
    draft = passagesReducer(draft, { type: "setNumber", id: 1, text: "11" });
    const described = describePassages(draft, riders);
    expect(described.rows.map((row) => row.place)).toEqual([1, 2, 3]);
    expect(passagesToSave(described)?.startNumbers).toEqual([21, 11]);
  });

  it("allow no gaps or repeats", () => {
    let draft = draftFromPassages([21, 21]);
    draft = passagesReducer(draft, { type: "setNumber", id: 2, text: "31" });
    draft = passagesReducer(draft, { type: "setNumber", id: 0, text: "" });
    expect(
      describePassages(draft, riders).rows.map((row) => row.problem),
    ).toEqual([
      "Type the start number of this place, or remove the row.",
      null,
      null,
      null,
    ]);
    const repeated = describePassages(draftFromPassages([21, 21]), riders);
    expect(repeated.rows[1]?.problem).toBe("No. 21 is already in place 1.");
    expect(passagesToSave(repeated)).toBeNull();
  });
});

describe("penalties", () => {
  it("read time penalties in seconds and points as numbers", () => {
    let draft = draftFromPenalties([
      { startNumber: 11, type: "time", amount: 60, reason: "Drafting" },
    ]);
    expect(draft.rows[0]?.amount).toBe("1:00");
    draft = penaltiesReducer(draft, {
      type: "change",
      id: 1,
      change: {
        number: "21",
        type: "points",
        amount: "10",
        reason: "Irregular sprint",
      },
    });
    expect(
      penaltiesToSave(describePenalties(draft, riders))?.penalties,
    ).toEqual([
      { startNumber: 11, type: "time", amount: 60, reason: "Drafting" },
      {
        startNumber: 21,
        type: "points",
        amount: 10,
        reason: "Irregular sprint",
      },
    ]);
  });

  it("need a rider, an amount and a reason", () => {
    const draft = penaltiesReducer(draftFromPenalties([]), {
      type: "change",
      id: 0,
      change: { number: "11", amount: "soon" },
    });
    expect(describePenalties(draft, riders).rows[0]?.problems).toEqual({
      number: null,
      amount: "Type the seconds, such as 20 or 1:00.",
      reason: "Give the reason, as fans will read it.",
    });
  });
});

describe("withdrawals", () => {
  it("send non-starters and abandons, each rider once", () => {
    const start: WithdrawalsDraft = {
      rows: [{ id: 0, number: "", outcome: "abandoned" }],
      nextId: 1,
      serverErrors: new Map(),
    };
    let draft = withdrawalsReducer(start, {
      type: "change",
      id: 0,
      change: { number: "31", outcome: "did not start" },
    });
    expect(
      withdrawalsToSave(describeWithdrawals(draft, riders))?.outcomes,
    ).toEqual([{ startNumber: 31, outcome: "did not start" }]);
    draft = withdrawalsReducer(draft, {
      type: "change",
      id: 1,
      change: { number: "31" },
    });
    expect(describeWithdrawals(draft, riders).rows[1]?.problem).toBe(
      "No. 31 is already listed.",
    );
  });
});
