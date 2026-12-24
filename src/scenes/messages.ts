import { BALANCE, type FillingId } from "../config/balance";
import type { Grade } from "../core/baking";
import { sureFilling, type ShiftEvent, type ShiftState } from "../core/shift";
import { fillingName } from "../core/pack";

export const GRADE_LABEL: Record<Grade, string> = {
  under: "덜 익음",
  light: "조금 일러요",
  perfect: "딱 좋음!",
  burnt: "탔어요",
};

/** 새 속재료의 이름과 특징 */
export function unlockMessage(filling: FillingId, secretName?: string): string {
  const { heatRate } = BALANCE.fillings.find(({ id }) => id === filling)!;
  const speed =
    heatRate > 1 ? "금방 익어요" : heatRate < 1 ? "천천히 익어요" : "팥처럼 익어요";
  return `${fillingName(filling, secretName)} 등장! ${speed}`;
}

/** 안내 줄에 보일 글과, 있으면 함께 그릴 속 무늬 */
export interface Banner {
  readonly text: string;
  readonly filling: FillingId | null;
}

/** 안내 줄에 잠깐 보이는 알림. 맨 앞의 것만 보이고 시간도 그것만 흐른다 */
export interface Notice extends Banner {
  readonly left: number;
}

export const NOTICE_SEC = 2.5;

const TRAY_FULL = "진열대가 가득 찼어요";

/** 새 속과 단골의 한마디는 차례를 기다리고, 진열대가 찬 것은 방금 누른 일의 답이라 바로 보인다. */
export function noteEvent(
  notices: readonly Notice[],
  event: ShiftEvent,
  secretName?: string,
): readonly Notice[] {
  if (event.type === "unlocked") {
    const { filling } = event;
    return [...notices, { text: unlockMessage(filling, secretName), filling, left: NOTICE_SEC }];
  }
  if (event.type === "regularLine") {
    return [...notices, { text: `“${event.text}”`, filling: null, left: NOTICE_SEC }];
  }
  if (event.type === "trayFull") {
    const others = notices.filter(({ text }) => text !== TRAY_FULL);
    return [{ text: TRAY_FULL, filling: null, left: NOTICE_SEC }, ...others];
  }
  return notices;
}

export function tickNotices(notices: readonly Notice[], deltaSec: number): readonly Notice[] {
  const [first, ...rest] = notices;
  if (first === undefined) return notices;
  const left = first.left - deltaSec;
  return left > 0 ? [{ ...first, left }, ...rest] : rest;
}

/** 잠깐 알림, 단골 예고, 줄 선 손님 수 순서로 하나만 보인다. */
export function bannerFor(
  notices: readonly Notice[],
  upcoming: ShiftState["upcoming"],
  queueLength: number,
): Banner | null {
  const [notice] = notices;
  if (notice !== undefined) return { text: notice.text, filling: notice.filling };
  if (upcoming !== null) {
    const { name, birthday } = upcoming.regular;
    const who = birthday ? `오늘 생일인 ${name}` : name;
    return { text: `${who} 님이 골목에 들어섰어요`, filling: sureFilling(upcoming.order) };
  }
  return queueLength > 0 ? { text: `줄 ${queueLength}명`, filling: null } : null;
}

/**
 * 글을 띄울 줄을 고른다. 줄마다 떠 있는 글의 순번이고 비었으면 undefined.
 * 빈 줄 가운데 가장 아래, 다 찼으면 가장 먼저 뜬 글의 줄이다.
 */
export function pickLane(lanes: readonly (number | undefined)[]): number {
  const empty = lanes.indexOf(undefined);
  if (empty >= 0) return empty;
  return lanes.indexOf(Math.min(...lanes.map((order) => order ?? Infinity)));
}

/** 일이 일어난 자리나 틀 위에 잠깐 보이는 글 */
export interface Popup {
  readonly text: string;
  readonly place: "seats" | "molds";
  readonly index: number;
}

export function eventPopup(event: ShiftEvent): Popup | null {
  const onSeat = (text: string, index: number): Popup => ({ text, place: "seats", index });
  switch (event.type) {
    case "paid":
      return onSeat(`+${event.amount}`, event.seat);
    case "completed":
      return event.regularBonus ? onSeat("단골 보너스!", event.seat) : null;
    case "left":
      return onSeat("생명 -1", event.seat);
    case "disappointed":
      return onSeat("덜 익어 생명 -1", event.seat);
    case "orderChanged":
      return onSeat("주문 바꿀래요", event.seat);
    case "extra":
      return onSeat("덤!", event.seat);
    case "baked":
      return { text: GRADE_LABEL[event.grade], place: "molds", index: event.mold };
    case "regularNotice": // 아래 넷은 안내 줄에 나온다
    case "regularLine":
    case "trayFull":
    case "unlocked":
    case "over":
      return null;
  }
}
