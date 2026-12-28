import { describe, expect, it } from "vitest";
import { createShift, tapMold, type Customer, type ShiftState } from "../src/core/shift";
import { SCORE_RULES } from "../src/core/modes/score";
import type { Mold } from "../src/core/baking";
import { boardMoves, morakMood } from "../src/scenes/moves";

const base = createShift(SCORE_RULES);
const mold = (more: Partial<Mold>): Mold => ({ phase: "cookingBack", filling: "redbean", front: 5, back: 5, sinceTap: 1, ...more });
const withMold = (first: Mold): ShiftState => ({ ...base, molds: [first, ...base.molds.slice(1)] });
const tap = (state: ShiftState) => tapMold(state, 0, "custard", SCORE_RULES).state;

describe("boardMoves", () => {
  it.each([
    [mold({ phase: "empty", filling: null, front: 0, back: 0 }), { type: "pour", mold: 0 }],
    [mold({ phase: "cookingFront", back: 0 }), { type: "flip", mold: 0 }],
    [mold({}), { type: "take", mold: 0, bun: { filling: "redbean", grade: "perfect" } }],
    [mold({ back: 9 }), { type: "burnt", mold: 0, filling: "redbean" }],
  ])("틀을 누른 결과를 움직임으로 바꾼다 %#", (first, move) => {
    const before = withMold(first);
    expect(boardMoves(before, tap(before))).toEqual([move]);
  });

  it("진열대에서 빠진 것은 누른 손님에게, 손님이 없으면 버리기 통으로 간다", () => {
    const light = { filling: "redbean", grade: "light" } as const;
    const good = { filling: "redbean", grade: "perfect" } as const;
    const before = { ...base, tray: [light, good, light] };
    const after = { ...base, tray: [light, light] };
    expect(boardMoves(before, after, 2)).toEqual([{ type: "hand", seat: 2, bun: good }]);
    expect(boardMoves(before, after)).toEqual([{ type: "toss", bun: good }]);
  });

  it("한 번에 여러 개를 건네면 하나씩 움직임을 만든다", () => {
    const bean = { filling: "redbean", grade: "perfect" } as const;
    const custard = { filling: "custard", grade: "light" } as const;
    const before = { ...base, tray: [bean, custard, bean, bean] };
    const after = { ...base, tray: [bean] };
    const moves = boardMoves(before, after, 1);
    expect(moves).toHaveLength(3);
    expect(moves).toContainEqual({ type: "hand", seat: 1, bun: custard });
    expect(moves.every((move) => move.type === "hand")).toBe(true);
  });

  it("달라진 것이 없으면 비어 있다", () => {
    expect(boardMoves(base, { ...base, seats: [{} as Customer, null, null] })).toEqual([]);
  });
});

describe("모락이의 표정", () => {
  it("좋은 일, 놀랄 일, 속상한 일에 다른 표정을 짓는다", () => {
    expect(morakMood({ type: "completed", seat: 0, combo: 1, regularBonus: false })).toBe("joy");
    expect(morakMood({ type: "regularNotice", name: "가", filling: "redbean" })).toBe("surprise");
    expect(morakMood({ type: "left", seat: 0 })).toBe("gloomy");
    expect(morakMood({ type: "baked", mold: 0, grade: "burnt" })).toBe("gloomy");
    expect(morakMood({ type: "paid", seat: 0, amount: 10 })).toBeNull();
  });
});
