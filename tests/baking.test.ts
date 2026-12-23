import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import {
  advance,
  clampDelta,
  createMold,
  isTapGuarded,
  fill,
  flip,
  judgeFinal,
  judgeSide,
  pour,
  takeOut,
  type Mold,
} from "../src/core/baking";

const NORMAL = BALANCE.doneness.perfectTo;
const THICK = BALANCE.doneness.perfectToUpgraded;

const baked = (front: number, back: number): Mold => ({
  phase: "cookingBack",
  filling: "redbean",
  front,
  back,
  sinceTap: 1,
});

describe("한 면 판정 경계값", () => {
  it.each([
    [0, "under"],
    [1.999, "under"],
    [2, "light"],
    [3.999, "light"],
    [4, "perfect"],
    [6.999, "perfect"],
    [7, "burnt"],
    [100, "burnt"],
  ])("기본 틀: %s -> %s", (doneness, expected) => {
    expect(judgeSide(doneness, NORMAL)).toBe(expected);
  });

  it.each([
    [3.999, "light"],
    [7, "perfect"],
    [7.999, "perfect"],
    [8, "burnt"],
  ])("두꺼운 틀: %s -> %s", (doneness, expected) => {
    expect(judgeSide(doneness, THICK)).toBe(expected);
  });
});

describe("최종 판정은 나쁜 쪽", () => {
  it.each([
    [5, 5, "perfect"],
    [5, 3, "light"],
    [5, 1, "under"],
    [3, 1, "under"],
    [1, 9, "burnt"],
    [9, 5, "burnt"],
  ])("앞 %s, 뒤 %s -> %s", (front, back, expected) => {
    expect(judgeFinal(front, back, NORMAL)).toBe(expected);
    expect(judgeFinal(back, front, NORMAL)).toBe(expected);
  });
});

describe("틀 상태", () => {
  it("반죽, 속, 뒤집기, 꺼내기 순서로 진행한다", () => {
    let mold = pour(createMold());
    expect(mold.phase).toBe("battered");
    mold = fill(mold, "custard");
    expect(mold).toMatchObject({ phase: "cookingFront", filling: "custard" });
    mold = flip(mold);
    expect(mold.phase).toBe("cookingBack");
    const result = takeOut(mold, 0, 8, NORMAL);
    expect(result).toMatchObject({ kind: "tray", bun: { filling: "custard", grade: "under" } });
    expect(result.mold).toEqual(createMold());
  });

  it("순서에 맞지 않는 입력은 무시한다", () => {
    const empty = createMold();
    expect(fill(empty, "redbean")).toBe(empty);
    expect(flip(empty)).toBe(empty);
    const battered = pour(empty);
    expect(pour(battered)).toBe(battered);
    expect(flip(battered)).toBe(battered);
    const front = fill(battered, "redbean");
    expect(fill(front, "custard")).toBe(front);
    expect(takeOut(front, 0, 8, NORMAL)).toEqual({ kind: "notReady", mold: front });
  });

  it("탄 것은 버리고, 진열대가 가득 차 있어도 버릴 수 있다", () => {
    expect(takeOut(baked(5, 8), 8, 8, NORMAL)).toEqual({ kind: "burnt", mold: createMold() });
  });

  it("진열대가 가득 차면 틀에 그대로 둔다", () => {
    const mold = baked(5, 5);
    expect(takeOut(mold, 8, 8, NORMAL)).toEqual({ kind: "trayFull", mold });
    expect(takeOut(mold, 7, 8, NORMAL).kind).toBe("tray");
  });
});

describe("익힘 누적", () => {
  it("빈 틀과 반죽만 부은 틀은 익지 않는다", () => {
    expect(advance(createMold(), 0.1, 1)).toEqual(createMold());
    const battered = advance(pour(createMold()), 0.1, 1);
    expect(battered).toMatchObject({ phase: "battered", front: 0, back: 0 });
  });

  it("아래쪽 면만 익는다", () => {
    let mold = advance(fill(pour(createMold()), "redbean"), 0.1, 1);
    expect(mold.front).toBeCloseTo(0.1);
    expect(mold.back).toBe(0);
    mold = advance(flip(mold), 0.05, 1);
    expect(mold.front).toBeCloseTo(0.1);
    expect(mold.back).toBeCloseTo(0.05);
  });

  it("굽는 속도 배율을 곱한다", () => {
    const mold = fill(pour(createMold()), "redbean");
    expect(advance(mold, 0.1, 0.5).front).toBeCloseTo(0.05);
  });

  it.each(BALANCE.fillings.map((f) => [f.name, f.id, f.heatRate] as const))(
    "%s은(는) 자기 속도로 익는다",
    (_name, id, heatRate) => {
      const mold = fill(pour(createMold()), id);
      expect(advance(mold, 0.1, 1).front).toBeCloseTo(0.1 * heatRate);
      expect(advance(flip(mold), 0.1, 0.5).back).toBeCloseTo(0.05 * heatRate);
    },
  );

  it("오래 멈췄다 돌아와도 한 번에 0.1초만 익는다", () => {
    expect(clampDelta(30)).toBe(0.1);
    expect(clampDelta(0.016)).toBe(0.016);
    expect(clampDelta(-1)).toBe(0);
  });
});

describe("연속 터치 보호", () => {
  it("반죽을 부은 뒤 0.2초 동안 막는다", () => {
    const mold = pour(createMold());
    expect(isTapGuarded(createMold())).toBe(false);
    expect(isTapGuarded(advance(mold, 0.19, 1))).toBe(true);
    expect(isTapGuarded(advance(mold, 0.2, 1))).toBe(false);
  });

  it("속을 넣거나 뒤집은 뒤에는 익는 속도와 관계없이 0.4초 동안 막는다", () => {
    for (const id of ["cheese", "mintchoco"] as const) {
      const front = fill(advance(pour(createMold()), 1, 1), id);
      expect(isTapGuarded(advance(front, 0.39, 0.5))).toBe(true);
      expect(isTapGuarded(advance(front, 0.4, 0.5))).toBe(false);
      const back = flip(advance(front, 1, 0.5));
      expect(isTapGuarded(advance(back, 0.39, 1))).toBe(true);
      expect(isTapGuarded(advance(back, 0.4, 1))).toBe(false);
    }
  });
});
