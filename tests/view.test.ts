import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import { bakeColor, BUN_COLOR } from "../src/art/palette";
import { MODES, VIEW_WIDTH, createLayout } from "../src/scenes/view";
import { PHONES, phoneView } from "./phones";

describe("화면 배치", () => {
  for (const [width, height] of PHONES) {
    for (const mode of MODES) {
      it(`${width}x${height} ${mode.label}: 단추가 48px 이상이고 겹치지 않는다`, () => {
        const { viewHeight, scale } = phoneView(width, height);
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
  const { perfect: GOLDEN, burnt: BLACK } = BUN_COLOR;

  it("익을수록 어두워져 흑백으로 봐도 네 단계가 구분된다", () => {
    const luma = (color: number): number =>
      0.299 * (color >> 16) + 0.587 * ((color >> 8) & 0xff) + 0.114 * (color & 0xff);
    const steps = [BUN_COLOR.under, BUN_COLOR.light, BUN_COLOR.perfect, BUN_COLOR.burnt].map(luma);
    steps.slice(1).forEach((value, i) => expect(steps[i]! - value).toBeGreaterThan(30));
  });

  it.each([BALANCE.doneness.perfectTo, BALANCE.doneness.perfectToUpgraded])(
    "%s부터 바로 탄 색이고, 직전에 어두워지며 경고한다",
    (perfectTo) => {
      expect(bakeColor(perfectTo - 1, perfectTo)).toBe(GOLDEN);
      expect(bakeColor(perfectTo - 0.25, perfectTo)).not.toBe(GOLDEN);
      expect(bakeColor(perfectTo, perfectTo)).toBe(BLACK);
    },
  );
});
