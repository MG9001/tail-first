import { describe, expect, it } from "vitest";
import { createMold, fill, pour } from "../src/core/baking";
import { livesLeft, SCORE_RULES } from "../src/core/modes/score";
import { ALLEY_REGULARS, orderSize, type Rng, type TraitId, type Visitor } from "../src/core/orders";
import {
  advanceShift,
  createShift,
  isPondering,
  patienceRatio,
  seatGuest,
  type Customer,
  type Guest,
  type ShiftEvent,
  type ShiftResult,
  type ShiftRules,
  type ShiftState,
} from "../src/core/shift";
import { seeded } from "./rng";

const STEP = 0.1;
const PATIENT: ShiftRules = { ...SCORE_RULES, patienceSec: () => Infinity };
const DALLAE = ALLEY_REGULARS[0]!;
const BOSEUL = ALLEY_REGULARS[1]!;

function run(
  state: ShiftState,
  seconds: number,
  rules: ShiftRules = SCORE_RULES,
  rng: Rng = seeded(1),
): ShiftResult {
  const events: ShiftEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const result = advanceShift(state, STEP, rules, rng);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

const guest = (id: number, more: Partial<Guest> = {}): Guest => ({
  id,
  regular: null,
  trait: null,
  order: { redbean: 2 },
  ...more,
});

const customer = (id: number, more: Partial<Customer> = {}, patience = 25): Customer => ({
  ...seatGuest(guest(id), patience, id),
  ...more,
});

/** 새 손님이 오지 않는 판 */
const quiet = (more: Partial<ShiftState> = {}): ShiftState => ({
  ...createShift(SCORE_RULES),
  nextArrivalAt: Infinity,
  ...more,
});

const crowd = (): Customer[] => [1, 2, 3].map((id) => customer(id, {}, Infinity));
const types = (events: readonly ShiftEvent[]) => events.map((e) => e.type);

describe("createShift", () => {
  it("규칙의 칸 수만큼 빈 틀과 자리로 시작한다", () => {
    const state = createShift({ ...SCORE_RULES, moldCount: 12, seats: 4 });
    expect(state.molds).toEqual(Array.from({ length: 12 }, createMold));
    expect(state.seats).toEqual([null, null, null, null]);
    expect(state).toMatchObject({ elapsed: 0, score: 0, misses: 0, arrivals: 0, over: false });
  });
});

describe("시간 진행", () => {
  it("오래 멈췄다 돌아와도 0.1초만 흐르고 틀과 손님에게 똑같이 흐른다", () => {
    const mold = { ...fill(pour(createMold()), "redbean"), front: 1 };
    const start = quiet({ molds: [mold], seats: [customer(1), null, null] });
    const { state } = advanceShift(start, 30, SCORE_RULES, seeded(1));
    expect(state.elapsed).toBeCloseTo(0.1);
    expect(state.molds[0]!.front).toBeCloseTo(1 + 0.1 * SCORE_RULES.heatRate);
    expect(state.seats[0]!.patience).toBeCloseTo(24.9);
    expect(state.seats[0]!.seatedFor).toBeCloseTo(0.1);
  });

  it("모드의 굽기 배율을 곱한다", () => {
    const start = quiet({ molds: [fill(pour(createMold()), "redbean")] });
    const { state } = advanceShift(start, STEP, { ...SCORE_RULES, heatRate: 0.5 }, seeded(1));
    expect(state.molds[0]!.front).toBeCloseTo(0.05);
  });
});

describe("도착", () => {
  it("첫 손님은 2초에 와서 바로 자리에 서고, 다음 간격은 그때부터 잰다", () => {
    // 2초 경계를 비껴가도록 0.05초에서 시작한다
    const before = run({ ...createShift(SCORE_RULES), elapsed: 0.05 }, 1.9).state;
    expect(before.arrivals).toBe(0);
    const first = run(before, 0.1).state;
    expect(first).toMatchObject({ arrivals: 1, seated: 1, queue: [] });
    expect(first.seats[0]).toMatchObject({ id: 1, seatOrder: 1 });
    expect(first.seats[0]!.patienceMax).toBeCloseTo(SCORE_RULES.patienceSec(2.05));
    expect(first.nextArrivalAt).toBeCloseTo(2.05 + SCORE_RULES.arrivalSec(2.05));

    const wait = SCORE_RULES.arrivalSec(2);
    expect(run(first, wait - 0.2).state.arrivals).toBe(1);
    expect(run(first, wait + 0.2).state.arrivals).toBe(2);
  });

  it("자리와 줄이 차면 도착을 미루고, 자리가 난 순간 와서 간격을 다시 잰다", () => {
    const full = run(createShift(PATIENT), 120, PATIENT).state;
    expect(full.arrivals).toBe(6);
    expect(full.queue).toHaveLength(3);

    const freed = { ...full, seats: [full.seats[0]!, null, full.seats[2]!] };
    const { state } = advanceShift(freed, STEP, PATIENT, seeded(2));
    expect(state.arrivals).toBe(7);
    expect(state.queue).toHaveLength(3);
    expect(state.seats[1]).toMatchObject({ id: full.queue[0]!.id, seatOrder: 4 });
    expect(state.nextArrivalAt).toBeCloseTo(state.elapsed + PATIENT.arrivalSec(state.elapsed));
  });

  it("줄에서는 인내심이 줄지 않고, 자리에 서는 순간의 값을 쓴다", () => {
    const rules: ShiftRules = { ...SCORE_RULES, patienceSec: (t) => (t < 50 ? 25 : 12) };
    const start = quiet({ elapsed: 40, seats: crowd(), queue: [guest(4)] });
    const waited = run(start, 20, rules).state;
    expect(waited.queue).toEqual([guest(4)]);
    const { state } = advanceShift({ ...waited, seats: [null, ...waited.seats.slice(1)] }, STEP, rules, seeded(1));
    expect(state.seats[0]).toMatchObject({ id: 4, patience: 12, patienceMax: 12 });
  });

  it("그때 열린 속과 최대 개수로 주문한다", () => {
    const rules: ShiftRules = { ...PATIENT, arrivalSec: () => 1, regularEvery: null, queueMax: 300 };
    const orders = run(createShift(rules), 50, rules).state.queue.map((g) => g.order);
    expect(orders.length).toBeGreaterThan(30);
    for (const order of orders) {
      expect(orderSize(order)).toBeLessThanOrEqual(2);
      expect(["redbean", "custard"]).toEqual(expect.arrayContaining(Object.keys(order)));
    }
  });
});

describe("영업이 무르익은 뒤의 주문", () => {
  it("60초가 지나고 점수가 높으면 3개 주문과 나중에 열린 속도 나온다", () => {
    const rules: ShiftRules = { ...PATIENT, arrivalSec: () => 1, regularEvery: null, queueMax: 300 };
    const start = { ...createShift(rules), elapsed: 60, score: 700 };
    const orders = run(start, 100, rules).state.queue.map((g) => g.order);
    expect(Math.max(...orders.map(orderSize))).toBe(3);
    const kinds = new Set(orders.flatMap((order) => Object.keys(order)));
    expect([...kinds].sort()).toEqual([...SCORE_RULES.openFillings(700)].sort());
  });
});

describe("떠나는 손님", () => {
  it.each([false, true])("인내심이 다하면 생명과 콤보를 잃고 번 돈은 남는다 (gotUnder %s)", (gotUnder) => {
    const leaving = customer(1, { patience: 0.05, given: 1, gotUnder });
    const start = quiet({ seats: [null, leaving, null], score: 40, combo: 4, maxCombo: 4 });
    const { state, events } = run(start, 0.5);
    expect(events).toEqual([{ type: "left", seat: 1 }]);
    expect(state).toMatchObject({ misses: 1, combo: 0, maxCombo: 4, score: 40 });
    expect(state.seats).toEqual([null, null, null]);
  });

  it("생명 1개에서 둘이 함께 떠나도 한 번만 끝나고, 그 뒤로는 아무것도 변하지 않는다", () => {
    const seats = [customer(1, { patience: 0.05 }), customer(2, { patience: 0.05 }), null];
    const { state, events } = advanceShift(quiet({ misses: 2, seats }), STEP, SCORE_RULES, seeded(1));
    expect(types(events)).toEqual(["left", "left", "over"]);
    expect(state.over).toBe(true);
    expect(livesLeft(state)).toBe(0);

    const after = advanceShift(state, STEP, SCORE_RULES, seeded(1));
    expect(after.state).toBe(state);
    expect(after.events).toEqual([]);
  });

  it("끝난 순간에는 새 손님이 오지 않는다", () => {
    const seats = [customer(1, { patience: 0.05 }), null, null];
    const start = quiet({ misses: 2, seats, nextArrivalAt: 0 });
    expect(advanceShift(start, STEP, SCORE_RULES, seeded(1)).state.arrivals).toBe(0);
  });
});

describe("주문을 다 받은 손님", () => {
  const served = (more: Partial<Customer> = {}) =>
    customer(1, { remaining: {}, given: 2, servedFor: 0, patience: 0.05, ...more });

  it("덜 익은 것을 받았으면 다음 진행에서 생명을 하나만 잃는다", () => {
    const start = quiet({ seats: [served({ gotUnder: true }), null, null], combo: 1 });
    const first = advanceShift(start, STEP, SCORE_RULES, seeded(1));
    expect(first.events).toEqual([{ type: "disappointed", seat: 0 }]);
    expect(first.state).toMatchObject({ misses: 1, combo: 1 });

    const rest = run(first.state, 3);
    expect(rest.events).toEqual([]);
    expect(rest.state.misses).toBe(1);
  });

  it("마지막 생명이면 실망한 뒤 바로 영업이 끝난다", () => {
    const start = quiet({ misses: 2, seats: [served({ gotUnder: true }), null, null] });
    const { state, events } = advanceShift(start, STEP, SCORE_RULES, seeded(1));
    expect(events).toEqual([{ type: "disappointed", seat: 0 }, { type: "over" }]);
    expect(state.over).toBe(true);
    expect(livesLeft(state)).toBe(0);
  });

  it("2초 뒤 자리를 비우고 생명은 그대로다", () => {
    const start = quiet({ seats: [served(), null, null] });
    expect(run(start, 1.8).state.seats[0]).not.toBeNull();
    const { state, events } = run(start, 2.2);
    expect(state.seats[0]).toBeNull();
    expect(state.misses).toBe(0);
    expect(events).toEqual([]);
  });
});

describe("단골", () => {
  const intervals: [string, ShiftRules][] = [
    ["점수 모드 간격", SCORE_RULES],
    ["늘 4.5초 간격", { ...SCORE_RULES, arrivalSec: () => 4.5 }],
  ];
  const frames = [1 / 120, 1 / 60, 1 / 30, 0.07, 0.1];
  const cases = intervals.flatMap(([name, rules]) => frames.map((frame) => ({ name, rules, frame })));

  it.each(cases)("다섯 번째마다 오고 8초 이상 전에 한 번 예고한다 ($name, 프레임 $frame 초)", ({ rules, frame }) => {
    const rng = seeded(3);
    const notices: { at: number; name: string; filling: string }[] = [];
    const visits: { at: number; guest: Guest }[] = [];
    let state: ShiftState = { ...createShift(rules), score: 1000 };
    while (state.arrivals < 10) {
      const before = state.arrivals;
      const result = advanceShift({ ...state, seats: [null, null, null] }, frame, rules, rng);
      state = result.state;
      for (const e of result.events) {
        if (e.type === "regularNotice") notices.push({ at: state.elapsed, name: e.name, filling: e.filling });
      }
      if (state.arrivals > before) visits.push({ at: state.elapsed, guest: state.seats[0]! });
    }

    const regulars = visits.filter((v) => v.guest.regular !== null);
    expect(regulars.map((v) => v.guest.id)).toEqual([5, 10]);
    expect(notices).toHaveLength(2);
    regulars.forEach((visit, i) => {
      const notice = notices[i]!;
      expect(visit.at - notice.at).toBeGreaterThan(8 - 1e-6); // 시간을 더하며 생기는 오차만 허용한다
      expect(visit.at - notice.at).toBeLessThanOrEqual(8.5);
      expect(visit.guest.regular).toEqual({ name: notice.name, favorite: notice.filling });
      expect(visit.guest.order).toHaveProperty(notice.filling);
    });
    expect(notices[0]!.name).not.toBe(notices[1]!.name);
  });

  it("regularEvery가 null이면 오지 않는다", () => {
    const rules: ShiftRules = { ...PATIENT, regularEvery: null, queueMax: 20 };
    const { state, events } = run(createShift(rules), 100, rules);
    expect(state.arrivals).toBeGreaterThan(5);
    expect(state.queue.every((g) => g.regular === null)).toBe(true);
    expect(events).toEqual([]);
  });

  const order = { redbean: 1 };
  const due = (more: Partial<ShiftState>): ShiftState =>
    quiet({ seats: crowd(), arrivals: 4, nextArrivalAt: 0, upcoming: { regular: DALLAE, order }, ...more });
  const dallae = guest(5, { regular: DALLAE, order });

  it("일반 손님만 있는 줄에서는 맨 앞에 서고, 서 있던 손님은 그대로다", () => {
    const start = due({ queue: [guest(3), guest(4)] });
    const { state } = advanceShift(start, STEP, PATIENT, seeded(1));
    expect(state.queue).toEqual([dallae, guest(3), guest(4)]);
    expect(state.seats.map((c) => c?.id)).toEqual([1, 2, 3]);
    expect(state.upcoming).toBeNull();
  });

  it("먼저 온 단골이 줄에 있으면 그 뒤에 선다", () => {
    const boseul = guest(3, { regular: BOSEUL });
    const { state } = advanceShift(due({ queue: [boseul, guest(4)] }), STEP, PATIENT, seeded(1));
    expect(state.queue).toEqual([boseul, dallae, guest(4)]);
  });

  it("앞 손님의 도착이 밀려 있으면 단골도 그만큼 늦게 올 것으로 보고 미리 예고하지 않는다", () => {
    const queue = [guest(4), guest(5), guest(6)];
    const start = due({ elapsed: 50, arrivals: 3, nextArrivalAt: 10, upcoming: null, queue });
    expect(run(start, 1, PATIENT).events).toEqual([]);
  });

  it("줄이 가득 차면 도착만 미뤄지고 예고는 유지된다", () => {
    const start = due({ queue: [guest(7), guest(8), guest(9)] });
    const { state, events } = run(start, 5, PATIENT);
    expect(events).toEqual([]);
    expect(state.arrivals).toBe(4);
    expect(state.upcoming).toEqual({ regular: DALLAE, order });

    const freed = { ...state, seats: [null, ...state.seats.slice(1)] };
    const next = advanceShift(freed, STEP, PATIENT, seeded(1)).state;
    expect(next.seats[0]!.id).toBe(7);
    expect(next.queue).toEqual([dallae, guest(8), guest(9)]);
  });
});

describe("수첩의 단골이 오는 판", () => {
  const visitor = (id: string, more: Partial<Visitor> = {}): Visitor => ({
    id,
    name: `손님 ${id}`,
    favorite: "secret",
    ...more,
  });
  const withBook = (...regulars: Visitor[]): ShiftRules => ({ ...PATIENT, regulars });

  /** 손님을 바로 보내며 count명이 올 때까지 돌린다 */
  function visit(rules: ShiftRules, count: number, seed: number) {
    const rng = seeded(seed);
    const guests: Guest[] = [];
    const events: ShiftEvent[] = [];
    let state = createShift(rules);
    while (state.arrivals < count) {
      const before = state.arrivals;
      const result = advanceShift({ ...state, seats: [null, null, null] }, STEP, rules, rng);
      state = result.state;
      events.push(...result.events);
      if (state.arrivals > before) guests.push(state.seats[0]!);
    }
    return { guests, events };
  }

  it("다섯 번째 손님마다 오고 생일 단골이 가장 먼저다", () => {
    const rules = withBook(visitor("a"), visitor("b", { birthday: true }), visitor("c"));
    for (let seed = 1; seed <= 20; seed++) {
      const { guests } = visit(rules, 16, seed);
      const regulars = guests.filter((g) => g.regular !== null);
      expect(regulars.map((g) => g.id)).toEqual([5, 10, 15]);
      expect(regulars[0]!.regular!.id).toBe("b");
      expect(new Set(regulars.map((g) => g.regular!.id)).size).toBe(3);
    }
  });

  it("좋아하는 속이 안 열렸으면 실제 주문에 든 속을 예고한다", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { guests, events } = visit(withBook(visitor("a", { avoid: "redbean" })), 5, seed);
      expect(guests[4]!.order).toHaveProperty("custard");
      expect(events.find((e) => e.type === "regularNotice")).toMatchObject({ filling: "custard" });
    }
  });

  it("자리에 설 때 한마디 가운데 하나를 한다. 없으면 말하지 않는다", () => {
    const lines = ["하나", "둘"];
    const said = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const { events } = visit(withBook(visitor("a", { lines })), 5, seed);
      const spoken = events.filter((e) => e.type === "regularLine");
      expect(spoken).toHaveLength(1);
      said.add(spoken[0]!.text);
    }
    expect(said).toEqual(new Set(lines));
    const quietOne = visit(withBook(visitor("a", { lines: [] })), 5, 1);
    expect(types(quietOne.events)).not.toContain("regularLine");
  });
});

describe("성격", () => {
  const always: ShiftRules = { ...SCORE_RULES, traitChance: 1 };
  const arriveAt = (elapsed: number, more: Partial<ShiftState> = {}) =>
    advanceShift(quiet({ elapsed, nextArrivalAt: elapsed, ...more }), STEP, always, seeded(1)).state.seats[0]!;

  it("40초가 지나야 붙는다", () => {
    expect(arriveAt(30).trait).toBeNull();
    expect(arriveAt(45).trait).toBe("hasty");
  });

  it.each([
    ["점수 모드의 20%", SCORE_RULES.traitChance, 0.2],
    ["0이면 없음", 0, 0],
  ])("일반 손님에게 붙는 비율은 규칙을 따른다 (%s)", (_, traitChance, expected) => {
    const rules: ShiftRules = {
      ...PATIENT,
      traitChance,
      arrivalSec: () => STEP / 2,
      regularEvery: null,
      queueMax: Infinity,
    };
    const start = { ...createShift(rules), elapsed: 120 };
    const { queue } = run(start, 300, rules).state;
    expect(queue.length).toBeGreaterThan(2500);
    const share = queue.filter((g) => g.trait !== null).length / queue.length;
    expect(Math.abs(share - expected)).toBeLessThanOrEqual(expected * 0.15);
  });

  it("단골에게는 붙지 않는다", () => {
    const visit = arriveAt(200, { arrivals: 4, upcoming: { regular: DALLAE, order: { redbean: 1 } } });
    expect(visit).toMatchObject({ regular: DALLAE, trait: null });
  });

  it("성급한 손님은 인내심이 0.7배다", () => {
    const patience = (trait: TraitId | null) => seatGuest(guest(1, { trait }), 20, 1);
    expect(patience("hasty").patienceMax).toBeCloseTo(14);
    expect(patience("hasty").patience).toBeCloseTo(14);
    expect(patience("chatty").patienceMax).toBe(20);
    expect(patience(null).patienceMax).toBe(20);
  });
});

describe("변덕쟁이", () => {
  const fickle = (more: Partial<Customer> = {}) =>
    customer(1, { trait: "fickle", seatedFor: 4.95, patience: 10, ...more });
  const step = (c: Customer, rules = SCORE_RULES) =>
    run(quiet({ seats: [c, null, null] }), 0.1, rules);

  it("5초까지 못 받으면 속을 한 번 바꾸고 인내심을 5초 돌려받는다", () => {
    const { state, events } = step(fickle());
    expect(events).toEqual([{ type: "orderChanged", seat: 0 }]);
    expect(state.seats[0]).toMatchObject({ order: { custard: 2 }, remaining: { custard: 2 }, changeDone: true });
    expect(state.seats[0]!.order).not.toHaveProperty("redbean");
    expect(state.seats[0]!.patience).toBeCloseTo(14.9);
    expect(run(state, 6).events).toEqual([]);
  });

  it("5초 전에는 바꾸지 않는다", () => {
    expect(step(fickle({ seatedFor: 4.5 })).events).toEqual([]);
  });

  it("돌려받아도 처음 인내심을 넘지 않는다", () => {
    expect(step(fickle({ patience: 23 })).state.seats[0]!.patience).toBe(25);
  });

  it("하나라도 받았으면 바꾸지 않는다", () => {
    const { state, events } = step(fickle({ given: 1, remaining: { redbean: 1 } }));
    expect(events).toEqual([]);
    expect(state.seats[0]).toMatchObject({ order: { redbean: 2 }, remaining: { redbean: 1 } });
    expect(state.seats[0]!.patience).toBeCloseTo(9.9);
  });

  it("바꿀 속이 없으면 그대로이고 나중에 속이 열려도 바꾸지 않는다", () => {
    const { state, events } = step(fickle(), { ...SCORE_RULES, openFillings: () => ["redbean"] });
    expect(events).toEqual([]);
    expect(state.seats[0]!.order).toEqual({ redbean: 2 });
    expect(state.seats[0]!.patience).toBeCloseTo(9.9);
    expect(run(state, 1).events).toEqual([]);
  });

  it("다른 손님은 바꾸지 않는다", () => {
    expect(step(fickle({ trait: "chatty" })).events).toEqual([]);
  });

  it("3초부터 바꾸기 전까지, 하나도 못 받았을 때만 고민한다", () => {
    expect(isPondering(fickle({ seatedFor: 2.9 }))).toBe(false);
    expect(isPondering(fickle({ seatedFor: 3 }))).toBe(true);
    expect(isPondering(fickle({ given: 1 }))).toBe(false);
    expect(isPondering(fickle({ trait: null }))).toBe(false);
    expect(isPondering(step(fickle()).state.seats[0]!)).toBe(false);
  });
});

describe("patienceRatio", () => {
  it("남은 비율을 0과 1 사이로 돌려준다", () => {
    expect(patienceRatio(customer(1))).toBe(1);
    expect(patienceRatio(customer(1, { patience: 12.5 }))).toBe(0.5);
    expect(patienceRatio(customer(1, { patience: -1 }))).toBe(0);
  });

  it("인내심이 무한이면 시간이 흘러도 1이다", () => {
    const { state } = run(quiet({ seats: [customer(1, {}, Infinity), null, null] }), 5);
    expect(patienceRatio(state.seats[0]!)).toBe(1);
  });
});
