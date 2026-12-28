import { BALANCE, type FillingId } from "../config/balance";
import { judgeSide, type Mold } from "./baking";
import { SCORE_RULES } from "./modes/score";
import {
  advanceShift,
  createShift,
  discardBun,
  seatGuest,
  tapMold,
  tapSeat,
  type ShiftRules,
  type ShiftState,
} from "./shift";

export type TutorialStep =
  | "pour"
  | "choose"
  | "fill"
  | "waitFront"
  | "flip"
  | "waitBack"
  | "takeOut"
  | "give"
  | "done";

interface Failure {
  readonly grade: "under" | "burnt";
  readonly side: "front" | "back" | "both";
}

export interface TutorialState {
  readonly shift: ShiftState;
  readonly filling: FillingId | null;
  /** 직전에 잘못 구운 이유. 다음 반죽을 부으면 지운다 */
  readonly failed: Failure | null;
}

/** 윗줄 가운데 칸 */
export const TUTORIAL_MOLD = Math.floor(BALANCE.mold.columns / 2);
export const TUTORIAL_FILLING: FillingId = "redbean";

const SEAT = Math.floor(SCORE_RULES.seats / 2);

/** 손님이 더 오지 않고, 끝나지 않고, 팥만 있는 판 */
export const TUTORIAL_RULES: ShiftRules = {
  ...SCORE_RULES,
  firstArrivalSec: Infinity,
  regularEvery: null,
  arrivalSec: () => Infinity,
  patienceSec: () => Infinity,
  openFillings: () => [TUTORIAL_FILLING],
  openTraits: () => [],
  isOver: () => false,
};

/** 팥 하나를 주문한 손님이 기다리고 있는 첫 상태 */
export function createTutorial(): TutorialState {
  const customer = seatGuest(
    { id: 1, regular: null, trait: null, order: { [TUTORIAL_FILLING]: BALANCE.customers.orderMin } },
    Infinity,
    1,
  );
  const shift = createShift(TUTORIAL_RULES);
  const seats = shift.seats.map((c, i) => (i === SEAT ? customer : c));
  return { shift: { ...shift, seats, arrivals: 1, seated: 1 }, filling: null, failed: null };
}

export function advanceTutorial(t: TutorialState, deltaSec: number): TutorialState {
  // 손님이 더 오지 않으니 무작위를 쓸 일이 없다
  return { ...t, shift: advanceShift(t.shift, deltaSec, TUTORIAL_RULES, () => 0).state };
}

export function chooseTutorialFilling(t: TutorialState, filling: FillingId): TutorialState {
  return filling === TUTORIAL_FILLING ? { ...t, filling } : t;
}

/** 덜 익었거나 탄 면 */
function failedSide(mold: Mold, grade: Failure["grade"]): Failure["side"] {
  const [front, back] = [mold.front, mold.back].map(
    (side) => judgeSide(side, TUTORIAL_RULES.perfectTo) === grade,
  );
  if (front && back) return "both";
  return front ? "front" : "back";
}

/** 정해진 틀만 누를 수 있다. 덜 익히거나 태우면 치우고 이유를 남긴다. */
export function tapTutorialMold(t: TutorialState, index: number): TutorialState {
  const before = t.shift.molds[index];
  if (index !== TUTORIAL_MOLD || before === undefined) return t;
  const { state, events } = tapMold(t.shift, index, t.filling, TUTORIAL_RULES);
  if (state === t.shift) return t;

  const baked = events.find((e) => e.type === "baked");
  if (baked?.grade === "under" || baked?.grade === "burnt") {
    const { grade } = baked;
    // 탄 것은 이미 버려졌고, 덜 익은 것은 진열대에서 치운다
    const shift = grade === "under" ? discardBun(state, TUTORIAL_FILLING).state : state;
    return { ...t, shift, failed: { grade, side: failedSide(before, grade) } };
  }
  const poured = state.molds[index]?.phase === "battered";
  return { ...t, shift: state, failed: poured ? null : t.failed };
}

export function tapTutorialSeat(t: TutorialState, seat: number): TutorialState {
  const { state } = tapSeat(t.shift, seat, TUTORIAL_RULES);
  return state === t.shift ? t : { ...t, shift: state };
}

const isBurnt = (doneness: number): boolean =>
  judgeSide(doneness, TUTORIAL_RULES.perfectTo) === "burnt";

export function tutorialStep({ shift, filling }: TutorialState): TutorialStep {
  const customer = shift.seats[SEAT];
  if (!customer || customer.servedFor !== null) return "done";
  if (shift.tray.length > 0) return "give";

  const mold = shift.molds[TUTORIAL_MOLD]!;
  const { perfectFrom } = BALANCE.doneness;
  switch (mold.phase) {
    case "empty":
      return "pour";
    case "battered":
      return filling === null ? "choose" : "fill";
    case "cookingFront":
      return mold.front < perfectFrom ? "waitFront" : "flip";
    case "cookingBack":
      // 앞면이 탔으면 이미 버릴 것이라 뒷면을 기다리게 하지 않는다
      return mold.back < perfectFrom && !isBurnt(mold.front) ? "waitBack" : "takeOut";
  }
}

export interface TutorialTarget {
  readonly kind: "mold" | "filling" | "seat";
  readonly index: number;
}

/** 지금 눌러야 할 곳. 기다릴 때와 끝났을 때는 null */
export function tutorialTarget(t: TutorialState): TutorialTarget | null {
  switch (tutorialStep(t)) {
    case "pour":
    case "fill":
    case "flip":
    case "takeOut":
      return { kind: "mold", index: TUTORIAL_MOLD };
    case "choose":
      return { kind: "filling", index: TUTORIAL_RULES.openFillings(0).indexOf(TUTORIAL_FILLING) };
    case "give":
      return { kind: "seat", index: SEAT };
    case "waitFront":
    case "waitBack":
    case "done":
      return null;
  }
}

const GUIDES: Record<TutorialStep, string> = {
  pour: "빈 틀을 눌러 반죽을 부어요",
  choose: "아래에서 팥을 골라요",
  fill: "틀을 눌러 팥을 넣어요",
  waitFront: "노릇노릇해질 때까지 기다려요",
  flip: "노릇노릇해요! 눌러서 뒤집어요",
  waitBack: "뒷면도 노릇노릇해질 때까지 기다려요",
  takeOut: "뒷면도 노릇노릇! 눌러서 꺼내요",
  give: "손님을 눌러 건네요",
  done: "잘했어요! 이제 진짜 장사예요",
};

const UNDER_SIDE: Record<Failure["side"], string> = {
  front: "앞면이",
  back: "뒷면이",
  both: "양쪽이",
};

const reason = ({ grade, side }: Failure): string =>
  grade === "under"
    ? `${UNDER_SIDE[side]} 덜 익었어요. 조금 더 기다려요. 다시 반죽부터!`
    : "너무 오래 두면 타요. 노릇할 때 눌러요. 다시 반죽부터!";

/** 지금 단계에서 보여 줄 한 줄 */
export function tutorialGuide(t: TutorialState): string {
  const step = tutorialStep(t);
  const mold = t.shift.molds[TUTORIAL_MOLD]!;

  if (step === "flip" && isBurnt(mold.front)) return "까맣게 탔어요. 눌러서 뒤집어요";
  if (step === "takeOut" && (isBurnt(mold.front) || isBurnt(mold.back))) {
    return "까맣게 탔어요. 눌러서 치워요";
  }
  // 건넬 때는 딱 좋은 것부터 나간다
  if (step === "give" && !t.shift.tray.some((bun) => bun.grade === "perfect")) {
    return `조금 일렀지만 괜찮아요. ${GUIDES.give}`;
  }
  if (step === "pour" && t.failed) return reason(t.failed);
  return GUIDES[step];
}
