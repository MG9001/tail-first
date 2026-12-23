import { describe, expect, it } from "vitest";
import { BALANCE, type FillingId } from "../src/config/balance";
import type { Bun } from "../src/core/baking";
import type { Order } from "../src/core/orders";
import { COUNT_WIDTH, bubbleItems, countLeft, seatParts } from "../src/scenes/drawSell";
import { createSellLayout, stackTray } from "../src/scenes/sellLayout";
import { VIEW_WIDTH, type Rect } from "../src/scenes/view";
import { PHONES, phoneView } from "./phones";

const { columns, rows } = BALANCE.mold;
const SEATS = BALANCE.customers.maxWaiting;

const apart = (a: Rect, b: Rect): boolean =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

const inside = (r: Rect, outer: Rect): boolean =>
  r.x >= outer.x &&
  r.y >= outer.y &&
  r.x + r.w <= outer.x + outer.w + 1e-9 &&
  r.y + r.h <= outer.y + outer.h + 1e-9;

function expectApart(rects: readonly Rect[]): void {
  rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
}

describe("영업 화면 배치", () => {
  for (const [width, height] of PHONES) {
    for (const fillings of [2, 3, 4, 5, 6]) {
      it(`${width}x${height} 속 ${fillings}개: 누르는 곳이 48px 이상이고 겹치지 않는다`, () => {
        const { viewHeight, scale } = phoneView(width, height);
        const l = createSellLayout(viewHeight, { columns, rows, seats: SEATS, fillings });
        const buttons = [l.pause, ...l.seats, ...l.molds, ...l.tray, l.trash, ...l.fillings];
        for (const r of buttons) {
          expect(Math.min(r.w, r.h) * scale).toBeGreaterThanOrEqual(48);
        }
        const all = [...buttons, l.lives, l.score, l.banner, l.trayLabel];
        const screen = { x: 0, y: 0, w: VIEW_WIDTH, h: viewHeight };
        for (const r of all) expect(inside(r, screen)).toBe(true);
        expectApart(all);

        expect(l.molds).toHaveLength(columns * rows);
        expect(l.seats).toHaveLength(SEATS);
        expect(l.tray).toHaveLength(fillings);
        expect(l.fillings).toHaveLength(fillings);
        expect(l.banner.h).toBeGreaterThanOrEqual(34);
        for (const r of l.molds) expect(r.h).toBeLessThanOrEqual(170);
        for (const r of l.seats) {
          expect(r.w).toBeGreaterThanOrEqual(118);
          expect(r.h).toBeGreaterThanOrEqual(120);
        }
      });
    }
  }
});

describe("진열대 묶기", () => {
  const bun = (filling: FillingId, grade: Bun["grade"]): Bun => ({ filling, grade });
  const open: FillingId[] = ["redbean", "custard", "sweetpotato"];

  it("열린 속 순서로 개수와 가장 나쁜 판정을 묶고, 없으면 null이다", () => {
    const tray = [bun("redbean", "perfect"), bun("redbean", "light"), bun("custard", "perfect")];
    expect(stackTray(tray, open)).toEqual([
      { filling: "redbean", count: 2, worst: "light", mixed: true },
      { filling: "custard", count: 1, worst: "perfect", mixed: false },
      null,
    ]);
  });

  it("덜 익은 것이 가장 나쁘고, 같은 판정끼리는 섞인 것이 아니다", () => {
    const tray = [bun("custard", "light"), bun("custard", "under"), bun("redbean", "under"), bun("redbean", "under")];
    expect(stackTray(tray, open)).toEqual([
      { filling: "redbean", count: 2, worst: "under", mixed: false },
      { filling: "custard", count: 2, worst: "under", mixed: true },
      null,
    ]);
  });
});

describe("손님 자리", () => {
  const seats: Rect[] = PHONES.map(([width, height]) => {
    const { viewHeight } = phoneView(width, height);
    return createSellLayout(viewHeight, { columns, rows, seats: SEATS, fillings: 6 }).seats[1]!;
  });

  it("이름, 인내심 막대, 말풍선이 자리 안에서 겹치지 않는다", () => {
    for (const r of seats) {
      const { bubble, face, bar, name } = seatParts(r);
      const faceBox = { x: face.x - face.r, y: face.y - face.r, w: face.r * 2, h: face.r * 2 };
      const parts = [bubble, faceBox, bar, name];
      for (const part of parts) expect(inside(part, r)).toBe(true);
      expectApart(parts);
      expect(name.h).toBeGreaterThanOrEqual(18);
    }
  });

  it.each<[string, Order]>([
    ["한 종류", { redbean: 3 }],
    ["두 종류", { custard: 1, redbean: 2 }],
  ])("%s: 무늬와 개수 글자가 말풍선 안에서 겹치지 않는다", (_, order) => {
    for (const r of seats) {
      const items = bubbleItems(r, order);
      expect(Object.fromEntries(items.map((i) => [i.filling, i.count]))).toEqual(order);
      const boxes = items.flatMap((item) => {
        const radius = item.size * 0.6; // stamp의 바깥 원과 테두리
        return [
          { x: item.x - radius, y: item.y - radius, w: radius * 2, h: radius * 2 },
          { x: countLeft(item), y: item.y - 9, w: COUNT_WIDTH, h: 18 },
        ];
      });
      for (const box of boxes) expect(inside(box, seatParts(r).bubble)).toBe(true);
      expectApart(boxes);
    }
  });

  it("남은 주문이 없으면 비어 있다", () => {
    expect(bubbleItems(seats[0]!, {})).toEqual([]);
  });
});
