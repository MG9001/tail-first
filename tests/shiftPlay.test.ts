import { describe, expect, it } from "vitest";
import { BALANCE, type FillingId } from "../src/config/balance";
import { SCORE_RULES } from "../src/core/modes/score";
import { orderKinds } from "../src/core/orders";
import {
  advanceShift,
  createShift,
  discardBun,
  tapMold,
  tapSeat,
  type ShiftEvent,
  type ShiftResult,
  type ShiftState,
} from "../src/core/shift";
import { seeded } from "./rng";

const STEP = 0.05;
const STEPS_PER_ACTION = 6; // 0.3초마다 한 동작
const LIMIT_SEC = 600;
const READY = 4.5;

type Bot = (state: ShiftState) => ShiftResult;

/** 자리 손님에게 필요한데 진열대와 틀에 아직 없는 속 */
function missingFillings(state: ShiftState): FillingId[] {
  const stock = [...state.tray, ...state.molds].map((item) => item.filling);
  const missing: FillingId[] = [];
  for (const customer of state.seats) {
    if (customer === null) continue;
    for (const filling of orderKinds(customer.remaining)) {
      for (let n = customer.remaining[filling] ?? 0; n > 0; n--) {
        const index = stock.indexOf(filling);
        if (index >= 0) stock.splice(index, 1);
        else missing.push(filling);
      }
    }
  }
  return missing;
}

/** 건네기, 다 익은 틀 누르기, 모자란 속 굽기 순서로 할 수 있는 일 하나를 한다 */
const simpleBot: Bot = (state) => {
  const has = (filling: FillingId) => state.tray.some((bun) => bun.filling === filling);
  const seat = state.seats.findIndex(
    (c) => c !== null && c.servedFor === null && orderKinds(c.remaining).some(has),
  );
  if (seat >= 0) return tapSeat(state, seat, SCORE_RULES);

  const ready = state.molds.findIndex(
    (m) =>
      (m.phase === "cookingFront" && m.front >= READY) ||
      (m.phase === "cookingBack" && m.back >= READY),
  );
  if (ready >= 0) return tapMold(state, ready, null, SCORE_RULES);

  const filling = missingFillings(state)[0];
  if (filling === undefined) return { state, events: [] };
  const battered = state.molds.findIndex((m) => m.phase === "battered");
  const target = battered >= 0 ? battered : state.molds.findIndex((m) => m.phase === "empty");
  return tapMold(state, target, filling, SCORE_RULES);
};

/** 덤을 줄 수 있으면 주고, 주문에 없는 붕어빵은 버리며, 나머지는 simpleBot처럼 한다 */
const generousBot: Bot = (state) => {
  const extra = state.seats.findIndex(
    (c) =>
      c !== null &&
      c.servedFor !== null &&
      c.servedFor >= BALANCE.extra.guardSec &&
      state.tray.some((bun) => bun.grade !== "under" && c.order[bun.filling] !== undefined),
  );
  if (extra >= 0) return tapSeat(state, extra, SCORE_RULES);

  const unwanted = state.tray.find((bun) =>
    state.seats.every((c) => c === null || c.order[bun.filling] === undefined),
  );
  if (unwanted) return discardBun(state, unwanted.filling);
  return simpleBot(state);
};

const idle: Bot = (state) => ({ state, events: [] });

/** 끝나거나 제한 시간이 될 때까지 한 판을 돌리며 매 진행마다 상태를 확인한다 */
function play(seed: number, bot: Bot): { state: ShiftState; events: ShiftEvent[] } {
  const rng = seeded(seed);
  const events: ShiftEvent[] = [];
  let state = createShift(SCORE_RULES);
  for (let i = 1; !state.over && state.elapsed < LIMIT_SEC; i++) {
    const moved = advanceShift(state, STEP, SCORE_RULES, rng);
    const acted = i % STEPS_PER_ACTION === 0 ? bot(moved.state) : idle(moved.state);
    state = acted.state;
    events.push(...moved.events, ...acted.events);

    expect(state.tray.length).toBeLessThanOrEqual(BALANCE.tray.initial);
    expect(state.seats.length).toBeLessThanOrEqual(BALANCE.customers.maxWaiting);
    expect(state.queue.length).toBeLessThanOrEqual(BALANCE.score.queueMax);
    expect(state.combo).toBeLessThanOrEqual(state.maxCombo);
  }
  return { state, events };
}

describe("점수 모드 한 판", () => {
  it.each([1, 2, 3, 4, 5])("시드 %i: 자동으로 해도 규칙을 지키며 끝난다", (seed) => {
    const { state, events } = play(seed, simpleBot);
    const paid = events.reduce((sum, e) => sum + (e.type === "paid" ? e.amount : 0), 0);
    expect(state.score).toBeGreaterThan(0);
    expect(state.score).toBe(paid);
    expect(state.over).toBe(true);
    expect(state.misses).toBeGreaterThanOrEqual(BALANCE.score.lives);
    expect(state.elapsed).toBeLessThan(LIMIT_SEC);
    expect(events.filter((e) => e.type === "over")).toHaveLength(1);
  });

  it("덤을 주고 버려도 규칙을 지키며 끝난다", () => {
    let discarded = 0;
    const counting: Bot = (state) => {
      const result = generousBot(state);
      const lost = state.tray.length - result.state.tray.length;
      if (lost > 0 && result.events.length === 0) discarded += lost;
      return result;
    };
    const runs = [1, 2, 3, 4, 5].map((seed) => play(seed, counting));
    for (const { state, events } of runs) {
      const paid = events.reduce((sum, e) => sum + (e.type === "paid" ? e.amount : 0), 0);
      expect(state.over).toBe(true);
      expect(state.score).toBe(paid); // 덤과 버리기는 점수를 바꾸지 않는다
    }
    expect(runs.flatMap(({ events }) => events).some((e) => e.type === "extra")).toBe(true);
    expect(discarded).toBeGreaterThan(0);
  });

  it("아무것도 하지 않으면 0점으로 60초 안에 끝난다", () => {
    const { state } = play(1, idle);
    expect(state).toMatchObject({ over: true, score: 0 });
    expect(state.elapsed).toBeLessThan(60);
  });
});
