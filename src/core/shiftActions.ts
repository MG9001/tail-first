import { BALANCE, type FillingId } from "../config/balance";
import { fill, flip, isTapGuarded, pour, takeOut, type Bun, type Mold } from "./baking";
import { orderKinds, orderSize } from "./orders";
import { bunPrice, completionPay } from "./scoring";
import type { Customer, ShiftEvent, ShiftResult, ShiftRules, ShiftState } from "./shift";

const HAND_FIRST: readonly Bun["grade"][] = ["perfect", "light", "under"];
const EXTRA_FIRST: readonly Bun["grade"][] = ["light", "perfect"]; // 덤으로 under는 주지 않는다
const DISCARD_FIRST: readonly Bun["grade"][] = ["under", "light", "perfect"];

/** 알릴 일이 없는 결과. 할 일이 없으면 받은 state를 그대로 넣는다 */
const silent = (state: ShiftState): ShiftResult => ({ state, events: [] });

/** grades에 적힌 순서로, 같은 판정이면 먼저 놓인 것을 찾는다. 없으면 -1 */
function findBun(
  tray: readonly Bun[],
  kinds: readonly FillingId[],
  grades: readonly Bun["grade"][],
): number {
  for (const grade of grades) {
    const index = tray.findIndex((bun) => bun.grade === grade && kinds.includes(bun.filling));
    if (index >= 0) return index;
  }
  return -1;
}

const removeAt = (tray: readonly Bun[], index: number): Bun[] => tray.filter((_, i) => i !== index);

/** 틀을 누를 때마다 반죽과 속 넣기, 뒤집기, 꺼내기로 나아간다. filling은 지금 고른 속이다. */
export function tapMold(
  state: ShiftState,
  index: number,
  filling: FillingId | null,
  rules: ShiftRules,
): ShiftResult {
  const mold = state.molds[index];
  if (state.over || mold === undefined || isTapGuarded(mold)) return silent(state);
  const put = (next: Mold): ShiftState => ({
    ...state,
    molds: state.molds.map((m, i) => (i === index ? next : m)),
  });

  switch (mold.phase) {
    case "empty":
    case "battered": // 영업에서는 반죽만 부은 채로 머물지 않는다
      if (filling === null || !rules.openFillings(state.score).includes(filling)) {
        return silent(state);
      }
      return silent(put(fill(pour(mold), filling)));
    case "cookingFront":
      return silent(put(flip(mold)));
    case "cookingBack": {
      const out = takeOut(mold, state.tray.length, rules.trayCapacity, rules.perfectTo);
      if (out.kind === "notReady") return silent(state);
      if (out.kind === "trayFull") return { state, events: [{ type: "trayFull", mold: index }] };
      const tray = out.kind === "tray" ? [...state.tray, out.bun] : state.tray;
      const grade = out.kind === "tray" ? out.bun.grade : "burnt";
      return {
        state: { ...put(out.mold), tray },
        events: [{ type: "baked", mold: index, grade }],
      };
    }
  }
}

/** 추억 카드에 쓰려고 수첩의 단골에게 준 딱 좋은 것을 센다. 골목 주민은 번호가 없다 */
function countPerfect(state: ShiftState, customer: Customer, bun: Bun): ShiftState["perfects"] {
  const id = customer.regular?.id;
  if (id === undefined || bun.grade !== "perfect") return state.perfects;
  return { ...state.perfects, [id]: (state.perfects[id] ?? 0) + 1 };
}

/** 단골 보너스 때문에 바로 떠나지는 않게 조금은 남긴다. */
function losePatience(customer: Customer): Customer {
  const { othersPatienceLossSec, minPatienceLeftSec } = BALANCE.regularFirst;
  const { patience } = customer;
  const lowered = Math.max(patience - othersPatienceLossSec, minPatienceLeftSec);
  return { ...customer, patience: Math.min(patience, lowered) };
}

/** 지금 주문을 다 채우면 단골 보너스를 받는 때인지 */
export const inRegularBonus = (customer: Customer, rules: ShiftRules): boolean =>
  customer.regular !== null && customer.seatedFor <= rules.regularBonusWithinSec;

/** 하나를 건네고 값을 받는다. 주문이 다 차면 온기, 콤보, 다른 손님의 인내심 순서로 처리한다. */
function hand(state: ShiftState, seat: number, customer: Customer, rules: ShiftRules): ShiftResult {
  const index = findBun(state.tray, orderKinds(customer.remaining), HAND_FIRST);
  const bun = state.tray[index];
  if (bun === undefined) return silent(state);

  const { [bun.filling]: left = 0, ...others } = customer.remaining;
  const remaining = left > 1 ? { ...others, [bun.filling]: left - 1 } : others;
  const completed = orderSize(remaining) === 0;
  const given: Customer = {
    ...customer,
    remaining,
    given: customer.given + 1,
    gotUnder: customer.gotUnder || bun.grade === "under",
    allPerfect: customer.allPerfect && bun.grade === "perfect",
    servedFor: completed ? 0 : null,
  };

  let combo = bun.grade === "under" ? 0 : state.combo;
  const birthday = customer.regular?.birthday === true;
  let amount = bunPrice(bun.filling, bun.grade, birthday);
  let seats = state.seats.map((c, i) => (i === seat ? given : c));
  const events: ShiftEvent[] = [];

  if (completed) {
    if (given.allPerfect) combo += 1;
    const pay = completionPay({
      size: orderSize(given.order),
      gotUnder: given.gotUnder,
      allPerfect: given.allPerfect,
      combo,
      regularInTime: inRegularBonus(given, rules),
      hasty: given.trait === "hasty",
      birthday,
    });
    amount += pay.order + pay.combo + pay.regular + pay.tip;
    const regularBonus = pay.regular > 0;
    if (regularBonus) {
      seats = seats.map((c) =>
        c !== null && c.servedFor === null && c.seatOrder < given.seatOrder ? losePatience(c) : c,
      );
    }
    events.push({ type: "completed", seat, combo, regularBonus });
  }

  const score = state.score + amount;
  const before = rules.openFillings(state.score);
  for (const filling of rules.openFillings(score)) {
    if (!before.includes(filling)) events.push({ type: "unlocked", filling });
  }
  return {
    state: {
      ...state,
      tray: removeAt(state.tray, index),
      seats,
      score,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      perfects: countPerfect(state, customer, bun),
    },
    events: [{ type: "paid", seat, amount }, ...events],
  };
}

/** 주문을 다 받은 손님에게 덤을 주고 보낸다. 기다리는 다른 손님의 인내심이 늘어난다. */
function giveExtra(state: ShiftState, seat: number, customer: Customer): ShiftResult {
  const index = findBun(state.tray, orderKinds(customer.order), EXTRA_FIRST);
  const bun = state.tray[index];
  if (bun === undefined) return silent(state);
  const rate = customer.trait === "chatty" ? BALANCE.traits.chatty.extraGainRate : 1;
  const gain = BALANCE.extra.othersPatienceGainSec * rate;
  const seats = state.seats.map((c, i) => {
    if (i === seat) return null;
    if (c === null || c.servedFor !== null) return c;
    return { ...c, patience: Math.min(c.patience + gain, c.patienceMax) };
  });
  return {
    state: {
      ...state,
      tray: removeAt(state.tray, index),
      seats,
      perfects: countPerfect(state, customer, bun),
    },
    events: [{ type: "extra", seat }],
  };
}

/**
 * 줄 수 있는 것을 한 번에 다 건네고, 값은 모아서 한 번만 알린다.
 * 덜 익은 것은 생명을 잃게 하므로 좋은 것에 섞지 않는다. 그것뿐일 때만 하나씩 나간다.
 */
function handAll(state: ShiftState, seat: number, rules: ShiftRules): ShiftResult {
  let amount = 0;
  const others: ShiftEvent[] = [];
  let next = state;
  for (;;) {
    const customer = next.seats[seat];
    if (!customer || customer.servedFor !== null) break;
    const bun = next.tray[findBun(next.tray, orderKinds(customer.remaining), HAND_FIRST)];
    if (bun === undefined || (bun.grade === "under" && next !== state)) break;
    const handed = hand(next, seat, customer, rules);
    next = handed.state;
    for (const event of handed.events) {
      if (event.type === "paid") amount += event.amount;
      else others.push(event);
    }
    if (bun.grade === "under") break;
  }
  if (next === state) return silent(state);
  return { state: next, events: [{ type: "paid", seat, amount }, ...others] };
}

/** 기다리는 손님이면 주문한 것을 건네고, 다 받은 손님이면 덤을 준다. */
export function tapSeat(state: ShiftState, seat: number, rules: ShiftRules): ShiftResult {
  const customer = state.seats[seat];
  if (state.over || customer === null || customer === undefined) return silent(state);
  if (customer.servedFor === null) return handAll(state, seat, rules);
  // 연달아 건네다 실수로 덤까지 주지 않게 한다
  if (customer.servedFor < BALANCE.extra.guardSec) return silent(state);
  return giveExtra(state, seat, customer);
}

/** 고른 종류에서 판정이 나쁜 것부터 하나 버린다. */
export function discardBun(state: ShiftState, filling: FillingId): ShiftResult {
  const index = findBun(state.tray, [filling], DISCARD_FIRST);
  if (state.over || index < 0) return silent(state);
  return silent({ ...state, tray: removeAt(state.tray, index) });
}
