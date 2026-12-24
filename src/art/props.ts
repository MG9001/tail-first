import type { UpgradeId } from "../core/modes/score";
import { COLOR, css } from "./palette";
import { box, circle, ellipse, fill, heart, paper, poly, stroke, type Ctx } from "./paper";

const HEART = 0xe2574c;
const WOOD = 0x8a5636;

/** 남은 생명은 꽉 찬 하트, 잃은 생명은 점선 테두리만 남은 하트다 */
export function drawHeart(ctx: Ctx, size: number, full: boolean): void {
  if (full) {
    paper(ctx, HEART, heart(0, 0, size));
    fill(ctx, "rgb(255 255 255 / 45%)", ellipse(-size * 0.22, -size * 0.16, size * 0.09, size * 0.06));
    return;
  }
  ctx.save();
  ctx.setLineDash([3, 3]);
  stroke(ctx, "rgb(255 243 220 / 60%)", 1.6, heart(0, 0, size * 0.86));
  ctx.restore();
}

/** 가운데가 (0, 0)인 종이 카드 */
export function drawCard(ctx: Ctx, w: number, h: number, color: number, radius = 12): void {
  paper(ctx, color, box(-w / 2, -h / 2, w, h, radius), 1, { lift: 2 });
}

/** 말풍선. 꼬리는 상자 아래로 tail만큼 내려온다. 고민 중이면 점선 테두리를 두른다 */
export function drawBubble(ctx: Ctx, w: number, h: number, tail: number, pondering: boolean): void {
  paper(ctx, 0xffffff, (c) => {
    box(-w / 2, -h / 2, w, h, 9)(c);
    c.moveTo(6, h / 2 - 1);
    c.lineTo(0, h / 2 + tail);
    c.lineTo(-6, h / 2 - 1);
    c.closePath();
  }, 1, { edge: 0 });
  if (!pondering) return;
  ctx.save();
  ctx.setLineDash([5, 4]);
  stroke(ctx, css(COLOR.light), 2.5, box(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, 7));
  ctx.restore();
}

/** 진열대 한 칸. 나무 상자에 천을 깔았다 */
export function drawShelf(ctx: Ctx, w: number, h: number): void {
  paper(ctx, WOOD, box(-w / 2, -h / 2, w, h, 7), 1, { lift: 2 });
  paper(ctx, 0x4a2c1c, box(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 5), 1, { lift: 0, edge: 0.5 });
}

/** 버리기 통. on이면 뚜껑이 열린다 */
export function drawTrash(ctx: Ctx, w: number, h: number, on: boolean): void {
  drawCard(ctx, w, h, on ? COLOR.light : COLOR.panel, 9);
  const s = Math.min(w, h) * 0.36;
  ctx.save();
  ctx.translate(0, -h * 0.1);
  const color = on ? COLOR.ironDark : 0x8d99b8;
  paper(ctx, color, poly([-s * 0.42, -s * 0.18], [s * 0.42, -s * 0.18], [s * 0.32, s * 0.6], [-s * 0.32, s * 0.6]), 1, { lift: 0.8 });
  ctx.translate(-s * 0.5, -s * 0.24);
  if (on) ctx.rotate(-0.45);
  paper(ctx, color, box(0, -s * 0.12, s, s * 0.16, 1.5), 1, { lift: 0.8 });
  paper(ctx, color, box(s * 0.38, -s * 0.24, s * 0.24, s * 0.12, 1), 1, { lift: 0 });
  ctx.restore();
}

/** 골라야 할 곳이나 고른 것의 테두리 */
export function drawOutline(ctx: Ctx, w: number, h: number, color: number): void {
  stroke(ctx, "rgb(20 28 48 / 70%)", 6, box(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 10));
  stroke(ctx, css(color), 3.5, box(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 10));
}

/** 가게에 걸린 장비 그림. 가운데가 (0, 0)이고 폭이 s쯤이다 */
export function drawUpgrade(ctx: Ctx, s: number, id: UpgradeId): void {
  ctx.save();
  switch (id) {
    case "fan":
      ctx.rotate(0.3);
      paper(ctx, WOOD, box(-s * 0.05, s * 0.08, s * 0.1, s * 0.4, 3));
      paper(ctx, 0xe3c27a, ellipse(0, -s * 0.14, s * 0.36, s * 0.32), 1, { lift: 2 });
      stroke(ctx, "rgb(110 70 20 / 55%)", 1.4, (c) => {
        for (const angle of [-0.9, -0.45, 0, 0.45, 0.9]) {
          c.moveTo(0, s * 0.14);
          c.lineTo(Math.sin(angle) * s * 0.3, -s * 0.14 - Math.cos(angle) * s * 0.24);
        }
      });
      break;
    case "wideTray":
      paper(ctx, WOOD, box(-s * 0.48, -s * 0.05, s * 0.96, s * 0.32, 5), 1, { lift: 2 });
      paper(ctx, 0x4a2c1c, box(-s * 0.43, 0, s * 0.86, s * 0.2, 3), 1, { lift: 0 });
      for (const x of [-0.3, 0, 0.3]) {
        paper(ctx, COLOR.brown, ellipse(x * s, -s * 0.03, s * 0.13, s * 0.09));
        paper(ctx, COLOR.brown, ellipse(x * s, -s * 0.15, s * 0.11, s * 0.07));
      }
      break;
    case "thickMold":
      paper(ctx, 0x343e59, box(-s * 0.4, -s * 0.12, s * 0.8, s * 0.42, 7), 1, { lift: 2 });
      paper(ctx, COLOR.iron, box(-s * 0.4, -s * 0.3, s * 0.8, s * 0.46, 7), 1, { lift: 1 });
      fill(ctx, "#2b3551", ellipse(-s * 0.06, -s * 0.07, s * 0.24, s * 0.13));
      fill(ctx, "#2b3551", poly([s * 0.14, -s * 0.07], [s * 0.3, -s * 0.18], [s * 0.3, s * 0.04]));
      fill(ctx, "rgb(255 255 255 / 25%)", circle(-s * 0.33, -s * 0.23, 2));
      break;
  }
  ctx.restore();
}
