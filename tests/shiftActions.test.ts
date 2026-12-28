import { describe, expect, it } from "vitest";
import type { FillingId } from "../src/config/balance";
import { createMold, type Bun, type Mold } from "../src/core/baking";
import { SCORE_RULES } from "../src/core/modes/score";
import { ALLEY_REGULARS } from "../src/core/orders";
import {
  advanceShift,
  createShift,
  discardBun,
  inRegularBonus,
  seatGuest,
  tapMold,
  tapSeat,
  type Customer,
  type ShiftEvent,
  type ShiftState,
} from "../src/core/shift";
import { seeded } from "./rng";

const bun = (filling: FillingId, grade: Bun["grade"]): Bun => ({ filling, grade });
const PERFECT = bun("redbean", "perfect");
const LIGHT = bun("redbean", "light");
const UNDER = bun("redbean", "under");
const DALLAE = ALLEY_REGULARS[0]!;

/** 팥 하나를 주문하고 자리에 선 손님 */
const customer = (id: number, more: Partial<Customer> = {}): Customer => {
  const order = more.order ?? { redbean: 1 };
  return { ...seatGuest({ id, regular: null, trait: null, order }, 25, id), ...more };
};

/** 주문을 다 받고 덤을 받을 수 있는 손님 */
const served = (id: number, more: Partial<Customer> = {}): Customer =>
  customer(id, { remaining: {}, given: 1, servedFor: 1, ...more });

/** 새 손님이 오지 않는 판 */
const shift = (more: Partial<ShiftState> = {}): ShiftState => ({
  ...createShift(SCORE_RULES),
  nextArrivalAt: Infinity,
  ...more,
});

const mold = (more: Partial<Mold>): Mold => ({ ...createMold(), sinceTap: 1, ...more });
const cooked = (front: number, back: number): Mold =>
  mold({ phase: "cookingBack", filling: "redbean", front, back });

const wait = (state: ShiftState, tenths: number): ShiftState => {
  for (let i = 0; i < tenths; i++) state = advanceShift(state, 0.1, SCORE_RULES, seeded(1)).state;
  return state;
};
const seatTap = (state: ShiftState, seat = 0) => tapSeat(state, seat, SCORE_RULES);

/** 0번 자리를 차례로 눌러 진열대의 것을 건넨다 */
const giveAll = (state: ShiftState, times: number) => {
  const events: ShiftEvent[] = [];
  for (let i = 0; i < times; i++) {
    const result = seatTap(state);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
};

describe("tapMold", () => {
  const tap = (state: ShiftState, filling: FillingId | null = "redbean") =>
    tapMold(state, 0, filling, SCORE_RULES);

  it("누를 때마다 반죽과 속 넣기, 뒤집기, 꺼내기로 나아가고 보호 시간 안의 누르기는 무시한다", () => {
    let state = tap(shift()).state;
    expect(state.molds[0]).toMatchObject({ phase: "cookingFront", filling: "redbean", front: 0 });
    expect(state.molds.slice(1)).toEqual(Array.from({ length: 5 }, createMold));

    const cooking = wait(state, 3);
    expect(tap(cooking).state).toBe(cooking);
    state = tap(wait(state, 4)).state;
    expect(state.molds[0]!.phase).toBe("cookingBack");

    const flipped = wait(state, 3);
    expect(tap(flipped).state).toBe(flipped);
    const out = tap(wait(state, 4));
    expect(out.state.molds[0]).toEqual(createMold());
    expect(out.state.tray).toEqual([UNDER]);
    expect(out.events).toEqual([{ type: "baked", mold: 0, grade: "under" }]);
  });

  it("속을 고르지 않았거나 열리지 않은 속이면 빈 틀을 그대로 둔다", () => {
    const state = shift();
    expect(tap(state, null)).toEqual({ state, events: [] });
    expect(tap(state, null).state).toBe(state);
    expect(tap(state, "sweetpotato").state).toBe(state);
    expect(tap({ ...state, score: 100 }, "sweetpotato").state.molds[0]!.filling).toBe("sweetpotato");
  });

  it("속을 고르지 않아도 뒤집기와 꺼내기는 된다", () => {
    const state = shift({ molds: [mold({ phase: "cookingFront", filling: "redbean" }), cooked(5, 5)] });
    expect(tapMold(state, 0, null, SCORE_RULES).state.molds[0]!.phase).toBe("cookingBack");
    expect(tapMold(state, 1, null, SCORE_RULES).state.tray).toEqual([PERFECT]);
  });

  it("탄 것은 진열대가 가득 차도 버려지고 콤보와 생명에 영향이 없다", () => {
    const tray = Array.from({ length: 8 }, () => PERFECT);
    const { state, events } = tap(shift({ molds: [cooked(7, 5)], tray, combo: 4, misses: 1 }));
    expect(events).toEqual([{ type: "baked", mold: 0, grade: "burnt" }]);
    expect(state).toMatchObject({ molds: [createMold()], combo: 4, misses: 1, score: 0 });
    expect(state.tray).toEqual(tray);
  });

  it("진열대가 가득 차면 알리기만 하고 틀에 둔다", () => {
    const start = shift({ molds: [cooked(5, 5)], tray: Array.from({ length: 8 }, () => PERFECT) });
    const { state, events } = tap(start);
    expect(state).toBe(start);
    expect(events).toEqual([{ type: "trayFull", mold: 0 }]);
  });

  it("없는 틀은 무시한다", () => {
    const start = shift();
    expect(tapMold(start, 99, "redbean", SCORE_RULES).state).toBe(start);
  });
});

describe("건네기", () => {
  it("한 번 누르면 줄 수 있는 것을 다 주고 값을 한 번에 더한다", () => {
    const order = { redbean: 2, custard: 1 };
    const start = shift({
      tray: [PERFECT, bun("custard", "perfect"), LIGHT, PERFECT],
      seats: [customer(1, { order }), null, null],
    });
    const { state, events } = seatTap(start);
    expect(state.tray).toEqual([LIGHT]);
    expect(state.seats[0]).toMatchObject({ remaining: {}, given: 3, allPerfect: true, servedFor: 0 });
    expect(state.score).toBe(16 + 17 + 16 + 6);
    expect(events).toEqual([
      { type: "paid", seat: 0, amount: 55 },
      { type: "completed", seat: 0, combo: 1, regularBonus: false },
    ]);
  });

  it("모자라면 있는 만큼만 주고 손님은 계속 기다린다", () => {
    const order = { redbean: 3 };
    const start = shift({ tray: [LIGHT, PERFECT], seats: [customer(1, { order }), null, null] });
    const { state, events } = seatTap(start);
    expect(state.tray).toEqual([]);
    expect(state.score).toBe(26);
    expect(state.seats[0]).toMatchObject({ remaining: { redbean: 1 }, given: 2, allPerfect: false, servedFor: null });
    expect(events).toEqual([{ type: "paid", seat: 0, amount: 26 }]);
  });

  it("덜 익은 것은 좋은 것에 섞어 주지 않고, 그것뿐일 때만 하나씩 준다", () => {
    const order = { redbean: 3 };
    const start = shift({ tray: [UNDER, PERFECT, UNDER], seats: [customer(1, { order }), null, null] });
    const first = seatTap(start).state;
    expect(first.tray).toEqual([UNDER, UNDER]);
    expect(first.seats[0]).toMatchObject({ remaining: { redbean: 2 }, gotUnder: false });
    const second = seatTap(first).state;
    expect(second.tray).toEqual([UNDER]);
    expect(second.seats[0]).toMatchObject({ remaining: { redbean: 1 }, gotUnder: true });
  });

  it("판정이 같으면 먼저 놓인 것부터 준다", () => {
    const [older, newer] = [{ ...PERFECT }, { ...PERFECT }];
    const start = shift({ tray: [older, newer], seats: [customer(1), null, null] });
    expect(seatTap(start).state.tray[0]).toBe(newer);
  });

  it("줄 것이 없거나 빈자리면 무시한다", () => {
    const start = shift({ tray: [bun("custard", "perfect")], seats: [customer(1), null, null] });
    expect(seatTap(start)).toEqual({ state: start, events: [] });
    expect(seatTap(start).state).toBe(start);
    expect(seatTap(start, 1).state).toBe(start);
    expect(seatTap(start, 99).state).toBe(start);
  });

  it("섞은 주문은 나눠 줘도 완성되고, 다 준 종류는 더 받지 않는다", () => {
    const start = shift({
      tray: [PERFECT, PERFECT],
      seats: [customer(1, { order: { redbean: 1, custard: 1 } }), null, null],
    });
    const half = seatTap(start).state;
    expect(half.seats[0]!.remaining).toEqual({ custard: 1 });
    expect(seatTap(half).state).toBe(half);
    const { state } = seatTap({ ...half, tray: [bun("custard", "perfect")] });
    expect(state.seats[0]).toMatchObject({ remaining: {}, servedFor: 0 });
    expect(state.score).toBe(16 + 17 + 4);
  });
});

describe("주문 완성", () => {
  it("완성 보너스를 주고 콤보를 올린다", () => {
    const { state, events } = giveAll(
      shift({ tray: [PERFECT, PERFECT], seats: [customer(1, { order: { redbean: 2 } }), null, null] }),
      1,
    );
    expect(state).toMatchObject({ score: 36, combo: 1, maxCombo: 1, tray: [] });
    expect(state.seats[0]).toMatchObject({ remaining: {}, given: 2, servedFor: 0 });
    expect(events.at(-1)).toEqual({ type: "completed", seat: 0, combo: 1, regularBonus: false });
    const paid = events.reduce((sum, e) => sum + (e.type === "paid" ? e.amount : 0), 0);
    expect(paid).toBe(36);
  });

  it.each([
    [1, 0],
    [2, 3],
    [4, 3],
    [5, 5],
  ])("콤보 %i에서 완성하면 콤보 보너스는 %i", (combo, bonus) => {
    const start = shift({ tray: [PERFECT], seats: [customer(1), null, null], combo, maxCombo: 5 });
    const { state } = seatTap(start);
    expect(state.score).toBe(18 + bonus);
    expect(state.combo).toBe(combo + 1);
    expect(state.maxCombo).toBe(Math.max(5, combo + 1));
  });

  it("light가 섞이면 콤보는 그대로이고 완성 보너스만 있다", () => {
    const start = shift({ tray: [LIGHT], seats: [customer(1), null, null], combo: 5, maxCombo: 5 });
    const { state, events } = seatTap(start);
    expect(state).toMatchObject({ score: 12, combo: 5, maxCombo: 5 });
    expect(events).toContainEqual({ type: "completed", seat: 0, combo: 5, regularBonus: false });
  });

  it("under를 건네는 순간 콤보가 0이 되고, 완성해도 보너스와 팁이 없다", () => {
    const hasty = customer(1, { order: { redbean: 2 }, trait: "hasty" });
    const start = shift({ tray: [UNDER], seats: [hasty, null, null], combo: 5, maxCombo: 5 });
    const first = seatTap(start).state;
    expect(first).toMatchObject({ score: 5, combo: 0, maxCombo: 5, misses: 0 });

    const done = seatTap({ ...first, tray: [PERFECT] }).state;
    expect(done).toMatchObject({ score: 21, combo: 0, misses: 0 });
    expect(done.seats[0]).toMatchObject({ gotUnder: true, servedFor: 0 });
    expect(wait(done, 1)).toMatchObject({ score: 21, misses: 1 });
    expect(wait(done, 5).misses).toBe(1);
  });

  it("마지막 생명을 잃어도 판 값은 남는다", () => {
    const start = shift({ tray: [UNDER], seats: [customer(1), null, null], misses: 2 });
    const done = seatTap(start).state;
    expect(done.over).toBe(false);
    expect(wait(done, 1)).toMatchObject({ score: 5, misses: 3, over: true });
  });

  it("성급한 손님은 4를 더 준다", () => {
    const start = shift({ tray: [PERFECT], seats: [customer(1, { trait: "hasty" }), null, null] });
    expect(seatTap(start).state.score).toBe(22);
  });
});

describe("추억 카드에 셀 붕어빵", () => {
  const known = { ...DALLAE, id: "a" };

  it("수첩의 단골에게 준 딱 좋은 것만 덤까지 센다", () => {
    const order = { redbean: 2 };
    const seats = [customer(1, { regular: known, order, remaining: order }), null, null];
    const { state } = giveAll(shift({ seats, tray: [PERFECT, LIGHT, PERFECT] }), 1);
    expect(state.perfects).toEqual({ a: 2 });

    const extra = shift({ seats: [served(1, { regular: known }), null, null], tray: [PERFECT] });
    expect(seatTap({ ...extra, perfects: { a: 2 } }).state.perfects).toEqual({ a: 3 });
    const light = shift({ seats: [served(1, { regular: known }), null, null], tray: [LIGHT] });
    expect(seatTap(light).state.perfects).toEqual({});
  });

  it("일반 손님과 골목 주민은 세지 않는다", () => {
    const seats = [customer(1), customer(2, { regular: DALLAE }), null];
    const first = seatTap(shift({ seats, tray: [PERFECT, PERFECT] })).state;
    expect(seatTap(first, 1).state.perfects).toEqual({});
  });
});

describe("단골 먼저", () => {
  const regular = (more: Partial<Customer> = {}) =>
    customer(5, { regular: DALLAE, seatedFor: 9.9, ...more });

  it("생일이면 붕어빵 값과 완성 보너스가 두 배이고 단골 보너스는 그대로다", () => {
    const pay = (birthday: boolean) => {
      const seats = [regular({ regular: { ...DALLAE, birthday } }), null, null];
      return seatTap(shift({ seats, tray: [PERFECT] })).state.score;
    };
    expect(pay(false)).toBe(16 + 2 + 5);
    expect(pay(true)).toBe(32 + 4 + 5);
  });

  it("13초 안에 채우면 더 주고, 먼저 서서 기다리는 손님만 인내심이 준다", () => {
    const queue = [{ id: 7, regular: null, trait: null, order: { redbean: 1 } }];
    const later = customer(6);
    const smiling = served(2, { patience: 9 });
    const start = shift({
      tray: [PERFECT],
      seats: [regular(), customer(1, { patience: 20 }), later, smiling],
      queue,
    });
    const { state, events } = seatTap(start);
    expect(state.score).toBe(23);
    expect(events).toContainEqual({ type: "completed", seat: 0, combo: 1, regularBonus: true });
    expect(state.seats[1]!.patience).toBe(17);
    expect(state.seats[2]).toBe(later);
    expect(state.seats[3]).toBe(smiling);
    expect(state.queue).toBe(queue);
  });

  it("먼저 섰는지는 도착 순번이 아니라 자리에 선 순서로 본다", () => {
    // 단골(5번)은 줄에서 앞질러 먼저 섰고, 4번은 먼저 왔지만 나중에 섰다
    const passed = customer(4, { seatOrder: 5 });
    const before = customer(6, { seatOrder: 3 });
    const start = shift({ tray: [PERFECT], seats: [regular({ seatOrder: 4 }), passed, before] });
    const { seats } = seatTap(start).state;
    expect(seats[1]!.patience).toBe(25);
    expect(seats[2]!.patience).toBe(22);
  });

  it.each([
    [4, 1],
    [2, 1],
    [0.5, 0.5],
  ])("남은 인내심 %d초는 %d초가 된다", (before, after) => {
    const start = shift({
      tray: [PERFECT],
      seats: [regular(), customer(1, { patience: before }), null],
    });
    expect(seatTap(start).state.seats[1]!.patience).toBe(after);
  });

  it("light가 섞여도 보너스를 준다", () => {
    const start = shift({ tray: [LIGHT], seats: [regular(), null, null] });
    expect(seatTap(start).state.score).toBe(10 + 2 + 5);
  });

  it.each([
    ["13초를 넘기면", 13.1, PERFECT, 18],
    ["under를 받으면", 5, UNDER, 5],
  ])("%s 보너스도 인내심 감소도 없다", (_, seatedFor, given, score) => {
    const start = shift({ tray: [given], seats: [regular({ seatedFor }), customer(1), null] });
    const { state, events } = seatTap(start);
    expect(state.score).toBe(score);
    expect(state.seats[1]!.patience).toBe(25);
    expect(events.at(-1)).toMatchObject({ type: "completed", regularBonus: false });
  });

  it("아직 다 채우지 않았으면 다른 손님은 그대로다", () => {
    const start = shift({
      tray: [PERFECT],
      seats: [regular({ order: { redbean: 2 }, remaining: { redbean: 2 } }), customer(1), null],
    });
    expect(seatTap(start).state.seats[1]!.patience).toBe(25);
  });
});

describe("inRegularBonus", () => {
  it("자리에 선 지 13초까지의 단골만 보너스 시간이다", () => {
    const regular = (seatedFor: number) => customer(1, { regular: DALLAE, seatedFor });
    expect(inRegularBonus(regular(0), SCORE_RULES)).toBe(true);
    expect(inRegularBonus(regular(13), SCORE_RULES)).toBe(true);
    expect(inRegularBonus(regular(13.01), SCORE_RULES)).toBe(false);
    expect(inRegularBonus(customer(1), SCORE_RULES)).toBe(false);
  });
});

describe("덤", () => {
  it("완성 뒤 0.4초가 지나야 줄 수 있다", () => {
    const done = seatTap(shift({ tray: [PERFECT, LIGHT], seats: [customer(1), null, null] })).state;
    const early = wait(done, 3);
    expect(seatTap(early)).toEqual({ state: early, events: [] });
    expect(seatTap(early).state).toBe(early);
    expect(seatTap(wait(done, 4)).events).toEqual([{ type: "extra", seat: 0 }]);
  });

  it("주문했던 종류의 light부터 하나 주고 자리를 비운다", () => {
    const start = shift({
      tray: [bun("custard", "light"), UNDER, PERFECT, LIGHT],
      seats: [served(1), null, null],
      score: 50,
      combo: 2,
    });
    const { state } = seatTap(start);
    expect(state.tray).toEqual([bun("custard", "light"), UNDER, PERFECT]);
    expect(state).toMatchObject({ seats: [null, null, null], score: 50, combo: 2, misses: 0 });
  });

  it("light가 없으면 perfect를 준다", () => {
    const start = shift({ tray: [UNDER, PERFECT], seats: [served(1), null, null] });
    expect(seatTap(start).state.tray).toEqual([UNDER]);
  });

  it("기다리는 다른 손님의 인내심만 처음 값까지 늘린다", () => {
    const smiling = served(4, { patience: 10 });
    const start = shift({
      tray: [LIGHT],
      seats: [served(1), customer(2, { patience: 10 }), customer(3, { patience: 24 }), smiling],
    });
    const { seats } = seatTap(start).state;
    expect(seats[1]!.patience).toBe(13);
    expect(seats[2]!.patience).toBe(25);
    expect(seats[3]).toBe(smiling);
  });

  it("수다쟁이가 받으면 두 배로 늘린다", () => {
    const start = shift({
      tray: [LIGHT],
      seats: [served(1, { trait: "chatty" }), customer(2, { patience: 10 }), null],
    });
    expect(seatTap(start).state.seats[1]!.patience).toBe(16);
  });

  it.each([
    ["under", UNDER],
    ["주문에 없던 종류", bun("custard", "perfect")],
  ])("%s만 있으면 무시하고 손님이 남는다", (_, only) => {
    const start = shift({ tray: [only], seats: [served(1), null, null] });
    expect(seatTap(start)).toEqual({ state: start, events: [] });
    expect(seatTap(start).state).toBe(start);
  });
});

describe("discardBun", () => {
  it("고른 종류에서 나쁜 판정부터 하나씩 버린다", () => {
    const custard = bun("custard", "under");
    let state = shift({ tray: [custard, PERFECT, LIGHT, UNDER], score: 30, combo: 2, misses: 1 });
    state = discardBun(state, "redbean").state;
    expect(state.tray).toEqual([custard, PERFECT, LIGHT]);
    state = discardBun(state, "redbean").state;
    expect(state.tray).toEqual([custard, PERFECT]);
    state = discardBun(state, "redbean").state;
    expect(state.tray).toEqual([custard]);
    expect(state).toMatchObject({ score: 30, combo: 2, misses: 1 });
  });

  it("그 종류가 없으면 무시한다", () => {
    const start = shift({ tray: [PERFECT] });
    expect(discardBun(start, "custard")).toEqual({ state: start, events: [] });
    expect(discardBun(start, "custard").state).toBe(start);
  });
});

describe("속재료 열림", () => {
  const sell = (score: number, openFillings = SCORE_RULES.openFillings) => {
    const order = { redbean: 2 };
    const start = shift({ tray: [LIGHT, LIGHT], seats: [customer(1, { order }), null, null], score });
    return tapSeat(start, 0, { ...SCORE_RULES, openFillings });
  };
  const unlocked = (result: ReturnType<typeof sell>) =>
    result.events.flatMap((e) => (e.type === "unlocked" ? [e.filling] : []));

  it("점수가 기준에 닿는 순간 한 번 알린다", () => {
    expect(unlocked(sell(75))).toEqual([]);
    const crossed = sell(99);
    expect(unlocked(crossed)).toEqual(["sweetpotato"]);
    expect(unlocked(sell(76))).toEqual(["sweetpotato"]);
    expect(unlocked(tapSeat(crossed.state, 0, SCORE_RULES))).toEqual([]);
  });

  it("완성 보너스로 넘어도 알린다", () => {
    const start = shift({ tray: [LIGHT], seats: [customer(1), null, null], score: 88 });
    const { state, events } = seatTap(start);
    expect(state.score).toBe(100);
    expect(events).toContainEqual({ type: "unlocked", filling: "sweetpotato" });
  });

  it("한 번에 두 기준을 넘으면 둘 다 알린다", () => {
    const result = sell(0, (score) =>
      score < 5 ? ["redbean"] : ["redbean", "sweetpotato", "mintchoco"],
    );
    expect(unlocked(result)).toEqual(["sweetpotato", "mintchoco"]);
  });
});

describe("끝난 판", () => {
  it("어떤 누르기에도 바뀌지 않는다", () => {
    const start = shift({ over: true, tray: [LIGHT], seats: [customer(1), served(2), null] });
    for (const result of [
      tapMold(start, 0, "redbean", SCORE_RULES),
      seatTap(start, 0),
      seatTap(start, 1),
      discardBun(start, "redbean"),
    ]) {
      expect(result.state).toBe(start);
      expect(result.events).toEqual([]);
    }
  });
});
