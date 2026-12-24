import type { ShiftEvent } from "../core/shift";
import type { Move } from "../scenes/moves";

export type SoundId =
  | "pour"
  | "fill"
  | "flip"
  | "take"
  | "burnt"
  | "hand"
  | "toss"
  | "complete"
  | "combo"
  | "lose"
  | "regular"
  | "unlock"
  | "extra"
  | "nudge"
  | "over"
  | "tap";

/** 움직임마다 나는 소리의 이름이 같다 */
export const moveSound = (move: Move): SoundId => move.type;

/** 화면에 보이는 일에만 소리를 붙인다. 소리로만 알리는 일은 없다 */
export function eventSound(event: ShiftEvent): SoundId | null {
  switch (event.type) {
    case "completed":
      return event.combo >= 3 || event.regularBonus ? "combo" : "complete";
    case "left":
    case "disappointed":
      return "lose";
    case "regularNotice":
      return "regular";
    case "unlocked":
      return "unlock";
    case "extra":
      return "extra";
    case "trayFull":
    case "orderChanged":
      return "nudge";
    case "over":
      return "over";
    case "baked":
    case "paid":
    case "regularLine":
      return null;
  }
}

/** 진동의 길이(ms). 없으면 울리지 않는다 */
export function eventBuzz(event: ShiftEvent): number | readonly number[] | null {
  switch (event.type) {
    case "left":
    case "disappointed":
      return [60, 50, 60];
    case "baked":
      return event.grade === "perfect" ? 15 : event.grade === "burnt" ? 80 : null;
    case "regularNotice":
      return 30;
    case "over":
      return 200;
    default:
      return null;
  }
}
