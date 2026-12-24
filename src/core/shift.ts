import { BALANCE, type FillingId } from "../config/balance";
import { advance, clampDelta, createMold, type Bun, type Grade, type Mold } from "./baking";
import {
  changeOrder,
  createOrder,
  orderKinds,
  pickRegular,
  pickTrait,
  type Order,
  type Rng,
  type TraitId,
  type Visitor,
} from "./orders";

export { discardBun, inRegularBonus, tapMold, tapSeat } from "./shiftActions";

/** 모드가 정하는 값. elapsed는 영업 시작부터 흐른 시간(초)이다. */
export interface ShiftRules {
  readonly moldCount: number;
  readonly heatRate: number;
  readonly perfectTo: number;
  readonly trayCapacity: number;
  readonly seats: number;
  readonly lives: number;
  readonly queueMax: number;
  readonly firstArrivalSec: number;
  readonly traitChance: number;
  /** null이면 단골이 오지 않는다 */
  readonly regularEvery: number | null;
  /** 오늘 올 수첩의 단골. 비었으면 골목 주민이 단골 역할을 한다 */
  readonly regulars: readonly Visitor[];
  readonly regularBonusWithinSec: number;
  arrivalSec(elapsed: number): number;
  patienceSec(elapsed: number): number;
  orderMax(elapsed: number): number;
  openFillings(score: number): readonly FillingId[];
  openTraits(elapsed: number): readonly TraitId[];
  isOver(state: ShiftState): boolean;
}

export interface Guest {
  /** 도착 순번, 1부터 */
  readonly id: number;
  readonly regular: Visitor | null;
  readonly trait: TraitId | null;
  readonly order: Order;
}

/** 자리에 선 손님 */
export interface Customer extends Guest {
  readonly seatOrder: number;
  readonly seatedFor: number;
  readonly patience: number;
  readonly patienceMax: number;
  readonly remaining: Order;
  readonly given: number;
  readonly gotUnder: boolean;
  readonly allPerfect: boolean;
  /** 주문을 다 받은 뒤 흐른 시간(초). null이면 아직 기다리는 중 */
  readonly servedFor: number | null;
  /** 덜 익은 것을 받은 일로 이미 생명을 잃게 했는지 */
  readonly missCounted: boolean;
  /** 변덕쟁이가 바꿀지 이미 판단했는지 */
  readonly changeDone: boolean;
}

export interface ShiftState {
  readonly elapsed: number;
  readonly molds: readonly Mold[];
  readonly tray: readonly Bun[];
  readonly seats: readonly (Customer | null)[];
  readonly queue: readonly Guest[];
  readonly arrivals: number;
  readonly nextArrivalAt: number;
  /** 예고했지만 아직 오지 않은 단골 */
  readonly upcoming: { readonly regular: Visitor; readonly order: Order } | null;
  readonly regularsSeen: readonly string[];
  /** 지금까지 자리에 선 손님 수 */
  readonly seated: number;
  readonly score: number;
  readonly combo: number;
  readonly maxCombo: number;
  readonly misses: number;
  /** 수첩의 단골(id)에게 준 딱 좋은 붕어빵 수 */
  readonly perfects: Readonly<Record<string, number>>;
  readonly over: boolean;
}

export type ShiftEvent =
  | { type: "regularNotice"; name: string; filling: FillingId }
  | { type: "regularLine"; seat: number; text: string }
  | { type: "left"; seat: number }
  | { type: "disappointed"; seat: number }
  | { type: "orderChanged"; seat: number }
  | { type: "over" }
  | { type: "baked"; mold: number; grade: Grade }
  | { type: "trayFull"; mold: number }
  | { type: "paid"; seat: number; amount: number }
  | { type: "completed"; seat: number; combo: number; regularBonus: boolean }
  | { type: "extra"; seat: number }
  | { type: "unlocked"; filling: FillingId };

export interface ShiftResult {
  readonly state: ShiftState;
  readonly events: readonly ShiftEvent[];
}

export const createShift = (rules: ShiftRules): ShiftState => ({
  elapsed: 0,
  molds: Array.from({ length: rules.moldCount }, createMold),
  tray: [],
  seats: Array.from({ length: rules.seats }, () => null),
  queue: [],
  arrivals: 0,
  nextArrivalAt: rules.firstArrivalSec,
  upcoming: null,
  regularsSeen: [],
  seated: 0,
  score: 0,
  combo: 0,
  maxCombo: 0,
  misses: 0,
  perfects: {},
  over: false,
});

/** 성급한 손님의 배율은 여기서 곱한다. */
export function seatGuest(guest: Guest, patienceSec: number, seatOrder: number): Customer {
  const rate = guest.trait === "hasty" ? BALANCE.traits.hasty.patienceRate : 1;
  const patience = patienceSec * rate;
  return {
    ...guest,
    seatOrder,
    seatedFor: 0,
    patience,
    patienceMax: patience,
    remaining: guest.order,
    given: 0,
    gotUnder: false,
    allPerfect: true,
    servedFor: null,
    missCounted: false,
    changeDone: false,
  };
}

/** 0부터 1까지. 인내심이 무한이면 1 */
export function patienceRatio({ patience, patienceMax }: Customer): number {
  if (!Number.isFinite(patienceMax)) return 1;
  return Math.min(Math.max(patience / patienceMax, 0), 1);
}

/** 아직 주문을 바꿀 수 있는 변덕쟁이인지 */
const mayChange = (c: Customer): boolean =>
  c.trait === "fickle" && c.servedFor === null && !c.changeDone && c.given === 0;

/** 변덕쟁이가 곧 주문을 바꾸려고 고민하는 중인지 */
export const isPondering = (customer: Customer): boolean =>
  mayChange(customer) && customer.seatedFor >= BALANCE.traits.fickle.warnFromSec;

/** 바꿀 때가 된 변덕쟁이의 판단. 바꿀 속이 없어도 판단은 한 번뿐이다. */
function decideChange(
  customer: Customer,
  open: readonly FillingId[],
  rng: Rng,
): { customer: Customer; changed: boolean } {
  const order = changeOrder(customer.order, open, rng);
  if (order === null) return { customer: { ...customer, changeDone: true }, changed: false };
  const patience = Math.min(
    customer.patience + BALANCE.traits.fickle.patienceGainSec,
    customer.patienceMax,
  );
  return {
    customer: { ...customer, order, remaining: order, patience, changeDone: true },
    changed: true,
  };
}

/** 자리에 선 손님의 시간을 흘리고, 떠난 손님과 놓친 수를 센다. */
function advanceSeats(state: ShiftState, dt: number, rules: ShiftRules, rng: Rng): ShiftResult {
  const events: ShiftEvent[] = [];
  let { misses, combo } = state;

  const seats = state.seats.map((before, seat): Customer | null => {
    if (before === null) return null;
    const customer = { ...before, seatedFor: before.seatedFor + dt };

    if (customer.servedFor !== null) {
      if (customer.gotUnder && !customer.missCounted) {
        misses += 1;
        events.push({ type: "disappointed", seat });
      }
      const servedFor = customer.servedFor + dt;
      if (servedFor >= BALANCE.extra.windowSec) return null;
      return { ...customer, servedFor, missCounted: customer.gotUnder };
    }

    const waiting = { ...customer, patience: customer.patience - dt };
    if (waiting.patience <= 0) {
      misses += 1;
      combo = 0;
      events.push({ type: "left", seat });
      return null;
    }
    if (!mayChange(waiting) || waiting.seatedFor < BALANCE.traits.fickle.changeAfterSec) {
      return waiting;
    }
    const decision = decideChange(waiting, rules.openFillings(state.score), rng);
    if (decision.changed) events.push({ type: "orderChanged", seat });
    return decision.customer;
  });

  return { state: { ...state, seats, misses, combo }, events };
}

/** 다음 단골이 도착할 것으로 보이는 시각 */
function nextRegularAt(state: ShiftState, every: number, rules: ShiftRules): number {
  let at = Math.max(state.nextArrivalAt, state.elapsed);
  for (let n = state.arrivals + 1; n % every !== 0; n++) at += rules.arrivalSec(at);
  return at;
}

/** 단골의 주문에 꼭 들어가는 속. 좋아하는 속이 안 열렸으면 다른 속이다 */
export const sureFilling = (order: Order): FillingId => orderKinds(order)[0]!;

/** 도착이 가까운 단골을 골라 주문을 정하고 한 번만 예고한다. */
function noticeRegular(state: ShiftState, rules: ShiftRules, rng: Rng): ShiftResult {
  if (rules.regularEvery === null || state.upcoming !== null) return { state, events: [] };
  const wait = nextRegularAt(state, rules.regularEvery, rules) - state.elapsed;
  // 한 프레임 늦게 알아채도 noticeSec이 온전히 남게 한다
  if (wait > BALANCE.regularFirst.noticeSec + BALANCE.maxDeltaSec) return { state, events: [] };

  const open = rules.openFillings(state.score);
  const { regular, seen } = pickRegular(rules.regulars, open, state.regularsSeen, rng);
  const { favorite, avoid } = regular;
  const order = createOrder(open, rules.orderMax(state.elapsed), rng, favorite, avoid);
  return {
    state: { ...state, upcoming: { regular, order }, regularsSeen: seen },
    events: [{ type: "regularNotice", name: regular.name, filling: sureFilling(order) }],
  };
}

/** 때가 됐고 줄에 자리가 있으면 한 명이 온다. 단골은 줄에서 다른 단골 뒤, 일반 손님 앞에 선다. */
function arrive(state: ShiftState, rules: ShiftRules, rng: Rng): ShiftState {
  const { elapsed, queue, upcoming } = state;
  if (elapsed < state.nextArrivalAt || queue.length >= rules.queueMax) return state;

  const id = state.arrivals + 1;
  const next = { ...state, arrivals: id, nextArrivalAt: elapsed + rules.arrivalSec(elapsed) };
  if (upcoming !== null && rules.regularEvery !== null && id % rules.regularEvery === 0) {
    // 단골은 늘 줄 앞쪽에 모여 있다
    const at = queue.filter((g) => g.regular !== null).length;
    const guest: Guest = { id, trait: null, ...upcoming };
    return { ...next, upcoming: null, queue: [...queue.slice(0, at), guest, ...queue.slice(at)] };
  }
  const guest: Guest = {
    id,
    regular: null,
    trait: pickTrait(rules.openTraits(elapsed), rules.traitChance, rng),
    order: createOrder(rules.openFillings(state.score), rules.orderMax(elapsed), rng),
  };
  return { ...next, queue: [...queue, guest] };
}

/** 줄의 앞에서부터 빈자리에 세운다. 인내심은 이때의 값으로 정하고, 단골은 한마디를 한다. */
function seatFromQueue(state: ShiftState, rules: ShiftRules, rng: Rng): ShiftResult {
  const events: ShiftEvent[] = [];
  const queue = [...state.queue];
  let { seated } = state;
  const seats = state.seats.map((customer, seat) => {
    if (customer !== null) return customer;
    const guest = queue.shift();
    if (guest === undefined) return null;
    seated += 1;
    const lines = guest.regular?.lines ?? [];
    const text = lines[Math.floor((lines.length > 1 ? rng() : 0) * lines.length)];
    if (text !== undefined) events.push({ type: "regularLine", seat, text });
    return seatGuest(guest, rules.patienceSec(state.elapsed), seated);
  });
  return { state: { ...state, seats, queue, seated }, events };
}

/** 한 프레임을 진행한다. 시간 제한은 여기서 한 번만 걸어 굽기와 손님에게 같은 시간이 흐른다. */
export function advanceShift(
  state: ShiftState,
  deltaSec: number,
  rules: ShiftRules,
  rng: Rng,
): ShiftResult {
  if (state.over) return { state, events: [] };
  const dt = clampDelta(deltaSec);
  const molds = state.molds.map((mold) => advance(mold, dt, rules.heatRate));
  const sold = advanceSeats({ ...state, elapsed: state.elapsed + dt, molds }, dt, rules, rng);
  if (rules.isOver(sold.state)) {
    return { state: { ...sold.state, over: true }, events: [...sold.events, { type: "over" }] };
  }
  const noticed = noticeRegular(sold.state, rules, rng);
  // 먼저 앉혀야 방금 난 자리만큼 줄이 줄어 다음 손님이 올 수 있다
  const waited = seatFromQueue(noticed.state, rules, rng);
  const arrived = seatFromQueue(arrive(waited.state, rules, rng), rules, rng);
  return {
    state: arrived.state,
    events: [...sold.events, ...noticed.events, ...waited.events, ...arrived.events],
  };
}
