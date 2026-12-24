import type { FillingId } from "../config/balance";
import { COLOR, css, FILLING_COLOR } from "./palette";
import { box, circle, ellipse, fill, paper, poly, star, stroke, type Ctx, type Path } from "./paper";

/** 붕어빵의 세로는 가로의 이만큼이다 */
export const BUN_RATIO = 0.56;

/** 머리가 왼쪽인 붕어빵 윤곽. 가운데가 (0, 0)이고 w는 전체 폭이다 */
const bunPath = (w: number): Path => (ctx) => {
  const p = (x: number, y: number): [number, number] => [x * w, y * w];
  ctx.moveTo(...p(-0.49, 0));
  ctx.bezierCurveTo(...p(-0.47, -0.19), ...p(-0.28, -0.26), ...p(-0.1, -0.26));
  ctx.bezierCurveTo(...p(0.08, -0.26), ...p(0.2, -0.15), ...p(0.27, -0.07));
  ctx.bezierCurveTo(...p(0.33, -0.15), ...p(0.4, -0.22), ...p(0.49, -0.23));
  ctx.quadraticCurveTo(...p(0.4, 0), ...p(0.49, 0.23));
  ctx.bezierCurveTo(...p(0.4, 0.22), ...p(0.33, 0.15), ...p(0.27, 0.07));
  ctx.bezierCurveTo(...p(0.2, 0.15), ...p(0.08, 0.26), ...p(-0.1, 0.26));
  ctx.bezierCurveTo(...p(-0.28, 0.26), ...p(-0.47, 0.19), ...p(-0.49, 0));
  ctx.closePath();
};

/** 틀에 파인 자리 */
export function drawHollow(ctx: Ctx, w: number): void {
  fill(ctx, "#2b3551", bunPath(w));
  stroke(ctx, "rgb(0 0 0 / 28%)", w * 0.018, bunPath(w));
}

/** 갓 부은 반죽. 아직 무늬가 찍히지 않았다 */
export function drawBatter(ctx: Ctx, w: number): void {
  paper(ctx, COLOR.cream, bunPath(w * 0.96));
  fill(ctx, "rgb(255 255 255 / 70%)", ellipse(-w * 0.2, -w * 0.1, w * 0.12, w * 0.035));
}

export function drawBun(ctx: Ctx, w: number, color: number): void {
  paper(ctx, color, bunPath(w));
  // 탄 것은 어두운 선이 보이지 않아 재 같은 밝은 선을 쓴다
  const dark = ((color >> 8) & 0xff) < 0x40;
  const ink = dark ? "rgb(150 130 120 / 45%)" : "rgb(70 32 8 / 42%)";
  const thin = Math.max(w * 0.018, 1);
  stroke(ctx, ink, thin, (c) => {
    c.arc(-w * 0.36, 0, w * 0.17, -0.95, 0.95); // 아가미
    for (const [x, y] of [[0.08, -0.1], [0.15, 0], [0.08, 0.1]] as const) {
      c.moveTo(x * w + w * 0.045, y * w - w * 0.045);
      c.arc(x * w, y * w, w * 0.064, -0.8, 0.8); // 비늘
    }
    for (const y of [-0.1, 0, 0.1]) {
      c.moveTo(w * 0.33, y * w * 0.6);
      c.lineTo(w * 0.41, y * w * 1.15); // 꼬리 결
    }
  });
  fill(ctx, dark ? "#7d6f68" : css(COLOR.ironDark), circle(-w * 0.37, -w * 0.065, Math.max(w * 0.022, 1.1)));
}

/** 속재료 무늬. 색을 구분하지 못해도 모양으로 알 수 있어야 한다. size는 안쪽 무늬의 폭이다. */
export function drawStamp(ctx: Ctx, size: number, filling: FillingId): void {
  const r = size / 2;
  paper(ctx, COLOR.cream, circle(0, 0, r * 1.15), 1, { lift: 0.8, edge: 0 });
  stroke(ctx, css(COLOR.ironDark), Math.max(size * 0.07, 1), circle(0, 0, r * 1.15));
  const color = css(FILLING_COLOR[filling]);
  switch (filling) {
    case "redbean": // 점 셋
      for (const [x, y] of [[0, -0.45], [-0.45, 0.35], [0.45, 0.35]] as const) {
        fill(ctx, color, circle(x * r, y * r, r * 0.32));
      }
      break;
    case "custard": // 물결 둘
      for (const y of [-0.35, 0.35]) {
        const wave: Path = (c) => {
          c.moveTo(-r * 0.7, y * r);
          c.bezierCurveTo(-r * 0.25, y * r - r * 0.55, r * 0.25, y * r + r * 0.55, r * 0.7, y * r);
        };
        const thick = Math.max(size * 0.18, 2);
        stroke(ctx, css(COLOR.ironDark), thick + 1.6, wave);
        stroke(ctx, color, thick, wave);
      }
      break;
    case "sweetpotato": // 길쭉한 타원
      fill(ctx, color, ellipse(0, 0, r * 0.48, r * 0.85));
      break;
    case "mintchoco": // 십자
      fill(ctx, color, box(-r * 0.25, -r * 0.78, r * 0.5, r * 1.56));
      fill(ctx, color, box(-r * 0.78, -r * 0.25, r * 1.56, r * 0.5));
      break;
    case "cheese": // 세모
      fill(ctx, color, poly([0, -r * 0.82], [-r * 0.8, r * 0.55], [r * 0.8, r * 0.55]));
      break;
    case "secret": // 별
      fill(ctx, color, star(0, 0, r * 0.92));
      break;
  }
}

/** 붕어빵 옆구리에 찍힌 무늬까지. facing이 -1이면 머리가 오른쪽이다 */
export function drawStampedBun(ctx: Ctx, w: number, color: number, filling: FillingId, facing: 1 | -1 = 1): void {
  ctx.save();
  ctx.scale(facing, 1);
  drawBun(ctx, w, color);
  ctx.restore();
  ctx.save();
  ctx.translate(-w * 0.09 * facing, 0);
  drawStamp(ctx, w * 0.25, filling);
  ctx.restore();
}

/** 쇠틀 한 칸. 가운데가 (0, 0)이다 */
export function drawMoldCell(ctx: Ctx, w: number, h: number, bunWidth: number): void {
  paper(ctx, COLOR.iron, box(-w / 2, -h / 2, w, h, 12), 1, { lift: 2 });
  paper(ctx, 0x3d4764, box(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 9), 1, { lift: 0, edge: 0.6 });
  drawHollow(ctx, bunWidth);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    fill(ctx, "rgb(255 255 255 / 18%)", circle(x * (w / 2 - 9), y * (h / 2 - 9), 1.8));
  }
}

/** 부채가 있을 때 딱 좋은 붕어빵 위의 반짝임 */
export function drawSparkle(ctx: Ctx, size: number): void {
  const spark = (x: number, y: number, r: number): Path => (c) => {
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y);
    c.quadraticCurveTo(x, y, x, y - r);
  };
  for (const [x, y, r] of [[-0.36, -0.2, 0.13], [0.3, -0.24, 0.09], [0.12, 0.22, 0.11]] as const) {
    fill(ctx, "#fff7c9", spark(x * size, y * size, r * size));
  }
}
