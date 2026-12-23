import { BALANCE, type FillingId } from "../config/balance";

export type Grade = "under" | "light" | "perfect" | "burnt";
export type MoldPhase = "empty" | "battered" | "cookingFront" | "cookingBack";

export interface Mold {
  readonly phase: MoldPhase;
  readonly filling: FillingId | null;
  readonly front: number;
  readonly back: number;
  /** 마지막으로 단계가 바뀐 뒤 흐른 시간(초) */
  readonly sinceTap: number;
}

export interface Bun {
  readonly filling: FillingId;
  readonly grade: Exclude<Grade, "burnt">;
}

export type TakeOutResult =
  | { kind: "tray"; mold: Mold; bun: Bun }
  | { kind: "burnt" | "trayFull" | "notReady"; mold: Mold };

/** 나쁜 판정부터 */
export const WORST_FIRST: readonly Grade[] = ["burnt", "under", "light", "perfect"];

export const createMold = (): Mold => ({
  phase: "empty",
  filling: null,
  front: 0,
  back: 0,
  sinceTap: 0,
});

export const pour = (mold: Mold): Mold =>
  mold.phase === "empty" ? { ...mold, phase: "battered", sinceTap: 0 } : mold;

export const fill = (mold: Mold, filling: FillingId): Mold =>
  mold.phase === "battered" ? { ...mold, phase: "cookingFront", filling, sinceTap: 0 } : mold;

export const flip = (mold: Mold): Mold =>
  mold.phase === "cookingFront" ? { ...mold, phase: "cookingBack", sinceTap: 0 } : mold;

/** 멈췄다 돌아와도 시간이 튀지 않게 한다. 한 프레임에 한 번, 모든 진행 계산 전에 부른다. */
export const clampDelta = (deltaSec: number): number =>
  Math.min(Math.max(deltaSec, 0), BALANCE.maxDeltaSec);

/** 같은 틀을 연달아 눌러 생기는 실수를 막는 시간인지 */
export function isTapGuarded(mold: Mold): boolean {
  if (mold.phase === "empty") return false;
  const { battered, cooking } = BALANCE.tapGuardSec;
  return mold.sinceTap < (mold.phase === "battered" ? battered : cooking);
}

/** 틀에 든 속재료가 1초에 익는 양. modeRate는 여유 모드나 하드 난이도의 배율이다. */
export function heatPerSec(mold: Mold, modeRate: number): number {
  const rate = BALANCE.fillings.find((f) => f.id === mold.filling)?.heatRate ?? 1;
  return BALANCE.heatSpeed * rate * modeRate;
}

/** 현재 아래쪽인 면만 익힌다. deltaSec은 clampDelta를 거친 값이어야 한다. */
export function advance(mold: Mold, deltaSec: number, modeRate: number): Mold {
  if (mold.phase === "empty") return mold;
  const next = { ...mold, sinceTap: mold.sinceTap + deltaSec };
  const gain = deltaSec * heatPerSec(mold, modeRate);
  if (mold.phase === "cookingFront") return { ...next, front: mold.front + gain };
  if (mold.phase === "cookingBack") return { ...next, back: mold.back + gain };
  return next;
}

/** perfectTo는 장비에 따라 달라지는 "딱 좋음"의 상한이며, 여기부터 탄다. */
export function judgeSide(doneness: number, perfectTo: number): Grade {
  if (doneness >= perfectTo) return "burnt";
  if (doneness < BALANCE.doneness.lightFrom) return "under";
  if (doneness < BALANCE.doneness.perfectFrom) return "light";
  return "perfect";
}

export function judgeFinal(front: number, back: number, perfectTo: number): Grade {
  const sides = [judgeSide(front, perfectTo), judgeSide(back, perfectTo)];
  return WORST_FIRST.find((grade) => sides.includes(grade)) ?? "perfect";
}

export function takeOut(
  mold: Mold,
  trayCount: number,
  trayCapacity: number,
  perfectTo: number,
): TakeOutResult {
  if (mold.phase !== "cookingBack" || mold.filling === null) return { kind: "notReady", mold };
  const grade = judgeFinal(mold.front, mold.back, perfectTo);
  if (grade === "burnt") return { kind: "burnt", mold: createMold() };
  if (trayCount >= trayCapacity) return { kind: "trayFull", mold };
  return { kind: "tray", mold: createMold(), bun: { filling: mold.filling, grade } };
}
