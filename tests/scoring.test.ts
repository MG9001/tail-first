import { describe, expect, it } from "vitest";
import { bunPrice, comboBonus, completionPay, type Completion } from "../src/core/scoring";

const base: Completion = {
  size: 3,
  gotUnder: false,
  allPerfect: true,
  combo: 3,
  regularInTime: true,
  hasty: false,
  birthday: false,
};

describe("bunPrice", () => {
  it("light는 정가, under는 절반 올림, perfect는 덤값을 더한다", () => {
    expect(bunPrice("redbean", "light")).toBe(10);
    expect(bunPrice("redbean", "under")).toBe(5);
    expect(bunPrice("redbean", "perfect")).toBe(16);
    expect(bunPrice("custard", "under")).toBe(6);
    expect(bunPrice("mintchoco", "under")).toBe(7);
  });
});

describe("생일", () => {
  it("붕어빵 값은 판정까지 계산한 뒤 두 배다", () => {
    expect(bunPrice("redbean", "perfect", true)).toBe(32);
    expect(bunPrice("redbean", "light", true)).toBe(20);
    expect(bunPrice("custard", "under", true)).toBe(12);
  });

  it("완성 보너스만 두 배이고 콤보와 단골 보너스는 그대로다", () => {
    expect(completionPay({ ...base, birthday: true })).toEqual({
      order: 12,
      combo: 3,
      regular: 15,
      tip: 0,
    });
  });
});

describe("comboBonus", () => {
  it("3명째부터 3, 6명째부터 5", () => {
    expect([0, 1, 2, 3, 5, 6, 20].map(comboBonus)).toEqual([0, 0, 0, 3, 3, 5, 5]);
  });
});

describe("completionPay", () => {
  it("완성, 콤보, 단골 보너스를 준다", () => {
    expect(completionPay(base)).toEqual({ order: 6, combo: 3, regular: 15, tip: 0 });
  });

  it("light가 섞이면 콤보 보너스만 없다", () => {
    expect(completionPay({ ...base, allPerfect: false, combo: 5 })).toEqual({
      order: 6,
      combo: 0,
      regular: 15,
      tip: 0,
    });
  });

  it("under를 받았으면 아무 보너스도 없다", () => {
    expect(completionPay({ ...base, gotUnder: true, allPerfect: false, hasty: true })).toEqual({
      order: 0,
      combo: 0,
      regular: 0,
      tip: 0,
    });
  });

  it("성급한 손님은 4를 더 준다", () => {
    expect(completionPay({ ...base, regularInTime: false, hasty: true })).toEqual({
      order: 6,
      combo: 3,
      regular: 0,
      tip: 4,
    });
  });
});
