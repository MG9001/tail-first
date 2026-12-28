import type { MorakMood } from "../art/people";
import type { FillingId } from "../config/balance";
import type { Bun } from "../core/baking";
import type { ShiftEvent, ShiftState } from "../core/shift";

/** 한 번 눌러서 붕어빵에 일어난 일. 움직임과 소리를 여기에 맞춘다 */
export type Move =
  | { type: "pour" | "flip"; mold: number }
  | { type: "take"; mold: number; bun: Bun }
  | { type: "burnt"; mold: number; filling: FillingId }
  | { type: "hand"; seat: number; bun: Bun }
  | { type: "toss"; bun: Bun };

/** 누르기 전과 뒤의 판을 견준다. seat는 손님을 눌렀을 때만 있다 */
export function boardMoves(before: ShiftState, after: ShiftState, seat?: number): Move[] {
  const moves: Move[] = [];
  before.molds.forEach((from, mold) => {
    const to = after.molds[mold]!;
    if (from.phase === to.phase) return;
    if (to.phase === "cookingFront") moves.push({ type: "pour", mold });
    else if (to.phase === "cookingBack") moves.push({ type: "flip", mold });
    else if (after.tray.length > before.tray.length) {
      moves.push({ type: "take", mold, bun: after.tray[after.tray.length - 1]! });
    } else if (from.filling !== null) moves.push({ type: "burnt", mold, filling: from.filling });
  });
  if (after.tray.length < before.tray.length) {
    let kept = 0;
    for (const bun of before.tray) {
      // 남은 것은 순서가 그대로라 차례로 맞춰 보면 빠진 것만 남는다
      if (bun === after.tray[kept]) kept += 1;
      else moves.push(seat === undefined ? { type: "toss", bun } : { type: "hand", seat, bun });
    }
  }
  return moves;
}

/** 일이 생겼을 때 모락이가 잠깐 짓는 표정. 없으면 하던 표정을 이어 간다 */
export function morakMood(event: ShiftEvent): Exclude<MorakMood, "calm"> | null {
  switch (event.type) {
    case "completed":
    case "extra":
      return "joy";
    case "regularNotice":
    case "unlocked":
    case "orderChanged":
    case "trayFull":
      return "surprise";
    case "left":
    case "disappointed":
    case "over":
      return "gloomy";
    case "baked":
      return event.grade === "burnt" ? "gloomy" : event.grade === "perfect" ? "joy" : null;
    case "paid":
    case "regularLine":
      return null;
  }
}
