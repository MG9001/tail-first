import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import { createScoreRules, livesLeft, SCORE_RULES, type ScoreOptions } from "../src/core/modes/score";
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

describe("createScoreRules", () => {
  const rules = (more: Partial<ScoreOptions> = {}) =>
    createScoreRules({ difficulty: "normal", relaxed: false, upgrades: [], regulars: [], ...more });

  it("하드는 하드의 값을 쓰고, 없는 값은 일반과 같다", () => {
    const hard = rules({ difficulty: "hard" });
    expect(hard).toMatchObject({
      moldCount: 12,
      heatRate: 0.6,
      seats: 4,
      trayCapacity: 12,
      lives: 3,
      queueMax: 3,
      regularEvery: 5,
      regularBonusWithinSec: 15,
      perfectTo: 7,
    });
    expect(hard.arrivalSec(0)).toBeCloseTo(9);
    expect(hard.arrivalSec(210)).toBeCloseTo(4);
    expect(hard.patienceSec(0)).toBeCloseTo(35);
    expect(hard.patienceSec(210)).toBeCloseTo(18);
    expect([hard.orderMax(59), hard.orderMax(60)]).toEqual([2, 4]);
  });

  it("여유 모드는 천천히 익고 생명 5개, 인내심 1.6배, 단골 보너스 20초다", () => {
    const relaxed = rules({ relaxed: true });
    expect(relaxed).toMatchObject({ heatRate: 0.7, lives: 5, regularBonusWithinSec: 20, seats: 3 });
    expect(relaxed.patienceSec(0)).toBeCloseTo(40);
    expect(relaxed.arrivalSec(0)).toBeCloseTo(11);
    const missed = (misses: number) => ({ ...createShift(relaxed), misses });
    expect([relaxed.isOver(missed(4)), relaxed.isOver(missed(5))]).toEqual([false, true]);
  });

  it("하드에는 여유 모드를 적용하지 않는다", () => {
    const both = rules({ difficulty: "hard", relaxed: true });
    expect(both).toMatchObject({ heatRate: 0.6, lives: 3, regularBonusWithinSec: 15 });
    expect(both.patienceSec(0)).toBeCloseTo(35);
  });

  it("장비는 진열대와 딱 좋음 구간을 넓히고, 하드의 진열대는 그대로 12칸이다", () => {
    expect(rules({ upgrades: ["wideTray"] })).toMatchObject({ trayCapacity: 12, perfectTo: 7 });
    expect(rules({ upgrades: ["thickMold"] })).toMatchObject({ trayCapacity: 8, perfectTo: 8 });
    expect(rules({ difficulty: "hard", upgrades: ["wideTray", "thickMold"] })).toMatchObject({
      trayCapacity: 12,
      perfectTo: 8,
    });
    expect(rules({ upgrades: ["fan", "모르는 것"] })).toMatchObject({ trayCapacity: 8, perfectTo: 7 });
  });
});
