import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import { bakeColor } from "../src/scenes/draw";
import { MODES, VIEW_WIDTH, createLayout, viewHeightFor } from "../src/scenes/view";

const PHONES = [
  [360, 560],
  [360, 640],
  [360, 800],
  [390, 664],
  [390, 844],
  [430, 932],
] as const;

describe("화면 배치", () => {
  for (const [width, height] of PHONES) {
    for (const mode of MODES) {
      it(`${width}x${height} ${mode.label}: 단추가 48px 이상이고 겹치지 않는다`, () => {
        const viewHeight = viewHeightFor(width, height);
        const scale = Math.min(width / VIEW_WIDTH, height / viewHeight);
        const layout = createLayout(viewHeight, mode, BALANCE.fillings.length);
        const buttons = [...layout.modes, ...layout.molds, ...layout.fillings, layout.clear];
        for (const r of buttons) {
          expect(Math.min(r.w, r.h) * scale).toBeGreaterThanOrEqual(48);
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(VIEW_WIDTH);
          expect(r.y + r.h).toBeLessThanOrEqual(viewHeight);
        }
        const all = [...buttons, layout.tray];
        all.forEach((a, i) =>
          all.slice(i + 1).forEach((b) => {
            const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
            expect(apart).toBe(true);
          }),
        );
      });
    }
  }
});

describe("굽기 색", () => {
  const BROWN = 0xa85e2a;
  const BLACK = 0x1c1716;

  it.each([BALANCE.doneness.perfectTo, BALANCE.doneness.perfectToUpgraded])(
    "%s부터 바로 탄 색이고, 직전에 어두워지며 경고한다",
    (perfectTo) => {
      expect(bakeColor(perfectTo - 1, perfectTo)).toBe(BROWN);
      expect(bakeColor(perfectTo - 0.25, perfectTo)).not.toBe(BROWN);
      expect(bakeColor(perfectTo, perfectTo)).toBe(BLACK);
    },
  );
});
