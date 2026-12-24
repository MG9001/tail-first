import type { UpgradeId } from "../core/modes/score";
import { at, box, clay, ellipse, fill, line, type Ctx } from "./clay";
import { drawStampedBun } from "./food";
import { BUN_COLOR, COLOR, css } from "./palette";

const HEART = "M0,9C-14,-1 -10,-12 0,-5.5C10,-12 14,-1 0,9Z";

/** 남은 생명은 꽉 찬 하트, 잃은 생명은 어둡게 꺼진 하트다 */
export function drawHeart(ctx: Ctx, size: number, full: boolean): void {
  at(ctx, 0, 0, () => {
    clay(ctx, full ? 0xff5a5a : 0x5c3a45, HEART, { lift: 1, depth: full ? 3 : 0, shine: full ? 0.5 : 0.12 });
    if (full) at(ctx, -5, -4.5, () => fill(ctx, "rgb(255 255 255 / 75%)", ellipse(0, 0, 2.4, 1.5)), 1, -0.6);
  }, size / 22);
}

/** 가운데가 (0, 0)인 판 */
export function drawCard(ctx: Ctx, w: number, h: number, color: number, radius = 14): void {
  clay(ctx, color, box(-w / 2, -h / 2, w, h, radius), { depth: 4, shine: 0.3 });
}

/** 말풍선. 꼬리는 상자 아래로 tail만큼 내려온다. 고민 중이면 점선 테두리를 두른다 */
export function drawBubble(ctx: Ctx, w: number, h: number, tail: number, pondering: boolean): void {
  const r = Math.min(15, h / 2);
  const [x, y] = [w / 2, h / 2];
  clay(
    ctx,
    COLOR.paper,
    `M${-x + r},${-y}H${x - r}a${r},${r} 0 0 1 ${r},${r}V${y - r}a${r},${r} 0 0 1 ${-r},${r}H8Q3,${y + 1} 0,${y + tail}Q-3,${y + 1} -8,${y}H${-x + r}a${r},${r} 0 0 1 ${-r},${-r}V${-y + r}a${r},${r} 0 0 1 ${r},${-r}Z`,
    { depth: 2.5, shade: 0xd9bf9c, shine: 0 },
  );
  if (!pondering) return;
  ctx.save();
  ctx.setLineDash([5, 5]);
  line(ctx, css(COLOR.light), 2.5, box(-x + 3, -y + 3, w - 6, h - 6, r - 3));
  ctx.restore();
}

/** 구운 붕어빵이 쌓이는 철망 */
export function drawRack(ctx: Ctx, w: number, h: number): void {
  clay(ctx, COLOR.steel, box(-w / 2, -h / 2, w, h, 14), { depth: 4, shine: 0.6 });
  const inner = box(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 10);
  clay(ctx, 0x565768, inner, {
    lift: 0,
    depth: 0,
    shine: 0,
    inside: () => {
      for (let x = -w / 2 + 14; x < w / 2; x += 13) line(ctx, css(0x7b7d90), 2.2, `M${x},${-h / 2}V${h / 2}`);
    },
  });
}

/** 쌓인 개수를 적는 동그라미 */
export function drawCount(ctx: Ctx, size: number): void {
  fill(ctx, css(COLOR.paper), ellipse(0, 0, size / 2));
  fill(ctx, css(0xe2432f), ellipse(0, 0, size / 2 - 2));
}

/** 버리기 통. on이면 뚜껑이 열린다 */
export function drawTrash(ctx: Ctx, w: number, h: number, on: boolean): void {
  drawCard(ctx, w, h, on ? COLOR.light : 0x5b6480);
  at(ctx, 0, -h * 0.1, () => {
    const color = on ? COLOR.cream : 0xe4e8f3;
    clay(ctx, color, "M-12,-5H12L9.5,14Q9,16 7,16H-7Q-9,16 -9.5,14Z", { lift: 1, depth: 3, inside: () => line(ctx, "rgb(60 60 90 / 35%)", 2, "M-4.500,-1V12M4.5,-1V12") });
    at(ctx, -14, -7, () => {
      clay(ctx, color, box(9, -7, 10, 6, 2), { lift: 0.6, depth: 1 });
      clay(ctx, color, box(0, -3, 28, 6, 3), { lift: 0.8, depth: 1.5 });
    }, 1, on ? -0.42 : 0);
  }, Math.min(w, h) / 58);
}

/** 정지 단추 */
export function drawPauseButton(ctx: Ctx, size: number): void {
  clay(ctx, 0xffb23e, ellipse(0, 0, size / 2), { depth: 5 });
  const bar = size * 0.12;
  for (const side of [-1, 1]) fill(ctx, css(0x5a2a1a), box(side * size * 0.12 - bar / 2, -size * 0.2, bar, size * 0.4, 2));
}

/** 튜토리얼에서 눌러야 할 곳이나 고른 것의 테두리 */
export function drawOutline(ctx: Ctx, w: number, h: number, color: number): void {
  const edge = box(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 15);
  line(ctx, "rgb(42 26 34 / 55%)", 7, edge);
  line(ctx, css(color), 4.5, edge);
}

/** 가게에 걸린 장비 그림. 가운데가 (0, 0)이고 폭이 s쯤이다 */
export function drawUpgrade(ctx: Ctx, s: number, id: UpgradeId): void {
  at(ctx, 0, 0, () => {
    if (id === "fan") {
      ctx.rotate(0.3);
      clay(ctx, COLOR.wood, box(-4, 10, 8, 34, 4));
      clay(ctx, 0xf2cf86, "M0,18C-34,16 -42,-10 -28,-28C-14,-44 14,-44 28,-28C42,-10 34,16 0,18Z", {
        inside: () => line(ctx, css(0xc48f45), 2, "M0,18V-42M0,18L-17,-38M0,18L17,-38M0,18L-34,-22M0,18L34,-22"),
      });
      clay(ctx, COLOR.red, ellipse(0, 13, 7), { lift: 1 });
    } else if (id === "wideTray") {
      at(ctx, 0, 12, () => drawRack(ctx, 92, 42));
      for (const [x, y] of [[-24, 8], [2, 10], [26, 8], [-11, -6], [14, -6]] as const) {
        at(ctx, x, y, () => drawStampedBun(ctx, 44, BUN_COLOR.perfect, x === 2 ? "custard" : "redbean"));
      }
    } else {
      clay(ctx, COLOR.ironDark, box(-42, -14, 84, 46, 13));
      clay(ctx, COLOR.iron, box(-42, -30, 84, 50, 13), { depth: 6, shine: 0.6 });
      at(ctx, 0, -6, () => drawStampedBun(ctx, 64, BUN_COLOR.perfect, "redbean"));
      line(ctx, css(COLOR.wood), 7, "M46,-4H54");
    }
  }, s / 100);
}

export type MenuIcon = "shop" | "notebook" | "settings";

/** 시작 화면 단추의 그림. 가운데가 (0, 0)이고 폭이 40쯤이다 */
export function drawMenuIcon(ctx: Ctx, icon: MenuIcon): void {
  if (icon === "shop") drawUpgrade(ctx, 40, "fan");
  else if (icon === "notebook") {
    clay(ctx, 0xd9657f, box(-14, -17, 29, 34, 5));
    fill(ctx, "rgb(74 20 40 / 35%)", box(-14, -17, 6, 34, 3));
    clay(ctx, COLOR.cream, "M3.5,8C-6,1 -3,-7 3.5,-2.5C10,-7 13,1 3.5,8Z", { lift: 0.8, depth: 2 });
  } else {
    const tooth = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `M${Math.cos(a) * 9},${Math.sin(a) * 9}L${Math.cos(a) * 14.5},${Math.sin(a) * 14.5}`;
    }).join("");
    line(ctx, css(0x8f93ad), 7.5, tooth);
    clay(ctx, 0xc9cde0, ellipse(0, 0, 12.5), { lift: 1 });
    clay(ctx, COLOR.button, ellipse(0, 0, 5), { lift: 0, depth: 0, shine: 0 });
  }
}
