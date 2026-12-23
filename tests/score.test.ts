import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import { livesLeft, SCORE_RULES } from "../src/core/modes/score";
import { createShift } from "../src/core/shift";

const withMisses = (misses: number) => ({ ...createShift(SCORE_RULES), misses });

describe("시간에 따른 난이도", () => {
  it("손님 간격은 210초까지 고르게 줄고 그 뒤로 그대로다", () => {
    expect(SCORE_RULES.arrivalSec(0)).toBeCloseTo(11);
    expect(SCORE_RULES.arrivalSec(105)).toBeCloseTo(7.75);
    expect(SCORE_RULES.arrivalSec(210)).toBeCloseTo(4.5);
    expect(SCORE_RULES.arrivalSec(999)).toBeCloseTo(4.5);
  });

  it("인내심도 210초까지 고르게 줄고 그 뒤로 그대로다", () => {
    expect(SCORE_RULES.patienceSec(0)).toBeCloseTo(25);
    expect(SCORE_RULES.patienceSec(105)).toBeCloseTo(18.5);
    expect(SCORE_RULES.patienceSec(210)).toBeCloseTo(12);
    expect(SCORE_RULES.patienceSec(999)).toBeCloseTo(12);
  });

  it("60초부터 주문이 최대 3개가 된다", () => {
    expect(SCORE_RULES.orderMax(59.9)).toBe(2);
    expect(SCORE_RULES.orderMax(60)).toBe(3);
  });

  it("성격은 성급, 변덕, 수다 순서로 열린다", () => {
    expect(SCORE_RULES.openTraits(39.9)).toEqual([]);
    expect(SCORE_RULES.openTraits(40)).toEqual(["hasty"]);
    expect(SCORE_RULES.openTraits(80)).toEqual(["hasty", "fickle"]);
    expect(SCORE_RULES.openTraits(120)).toEqual(["hasty", "fickle", "chatty"]);
  });
});

describe("점수에 따른 속재료", () => {
  it.each([
    [0, 2],
    [99, 2],
    [100, 3],
    [249, 3],
    [250, 4],
    [450, 5],
    [700, 6],
  ])("%i점이면 앞에서부터 %i종이 열린다", (score, count) => {
    const ids = BALANCE.fillings.map((f) => f.id);
    expect(SCORE_RULES.openFillings(score)).toEqual(ids.slice(0, count));
  });
});

describe("생명", () => {
  it.each([
    [0, 3],
    [2, 1],
    [3, 0],
    [4, 0],
  ])("%i번 놓치면 %i개 남고 음수가 되지 않는다", (misses, lives) => {
    expect(livesLeft(withMisses(misses))).toBe(lives);
  });

  it("생명이 0이 되면 끝난다", () => {
    expect(SCORE_RULES.isOver(withMisses(2))).toBe(false);
    expect(SCORE_RULES.isOver(withMisses(3))).toBe(true);
  });
});

describe("고정 값", () => {
  it("일반 난이도의 틀, 진열대, 자리, 단골 값을 쓴다", () => {
    expect(SCORE_RULES).toMatchObject({
      moldCount: 6,
      heatRate: 1,
      perfectTo: 7,
      trayCapacity: 8,
      seats: 3,
      queueMax: 3,
      firstArrivalSec: 2,
      traitChance: 0.2,
      regularEvery: 5,
      regularBonusWithinSec: 10,
    });
  });
});
