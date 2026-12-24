import { BALANCE, type FillingId } from "../config/balance";
import type { Bun } from "./baking";

export interface Completion {
  readonly size: number;
  readonly gotUnder: boolean;
  readonly allPerfect: boolean;
  /** 이 손님으로 오른 뒤의 값 */
  readonly combo: number;
  readonly regularInTime: boolean;
  readonly hasty: boolean;
  readonly birthday: boolean;
}

const birthdayRate = (birthday: boolean): number => (birthday ? BALANCE.birthdayMultiplier : 1);

/** 건넬 때 바로 받는 개당 값. 생일이면 다 계산한 뒤에 곱한다 */
export function bunPrice(filling: FillingId, grade: Bun["grade"], birthday = false): number {
  return gradePrice(filling, grade) * birthdayRate(birthday);
}

function gradePrice(filling: FillingId, grade: Bun["grade"]): number {
  const price = BALANCE.fillings.find((f) => f.id === filling)!.price;
  if (grade === "under") return Math.ceil(price * BALANCE.undercookedPriceRate);
  return grade === "perfect" ? price + BALANCE.bonus.perfect : price;
}

/** combo는 적은 수부터 적혀 있어 마지막으로 넘은 단계를 쓴다 */
export function comboBonus(combo: number): number {
  return BALANCE.combo.reduce<number>((bonus, step) => (combo >= step.from ? step.bonus : bonus), 0);
}

/** 주문을 다 채웠을 때의 보너스. under를 하나라도 받았으면 아무것도 없다. 생일 배율은 완성 보너스에만 곱한다. */
export function completionPay(c: Completion): {
  order: number;
  combo: number;
  regular: number;
  tip: number;
} {
  if (c.gotUnder) return { order: 0, combo: 0, regular: 0, tip: 0 };
  return {
    order: c.size * BALANCE.bonus.orderComplete * birthdayRate(c.birthday),
    combo: c.allPerfect ? comboBonus(c.combo) : 0,
    regular: c.regularInTime ? c.size * BALANCE.regularFirst.bonusPerItem : 0,
    tip: c.hasty ? BALANCE.traits.hasty.tip : 0,
  };
}
