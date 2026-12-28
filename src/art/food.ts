import type { FillingId } from "../config/balance";
import { at, box, clay, ellipse, fill, glow, line, star, type Ctx, type Path } from "./clay";
import { BUN_COLOR, COLOR, css, FILLING_COLOR, mix } from "./palette";

/** 붕어빵 그림의 폭. 아래 윤곽은 이 폭을 기준으로 쓴다 */
const BUN = 114;
/** 붕어빵의 세로는 가로의 이만큼이다. 등지느러미까지 넣는다 */
export const BUN_RATIO = 0.78;
/** 등지느러미만큼 몸이 아래로 치우친다 */
const BUN_DROP = 4;

/** 머리가 왼쪽인 통통한 붕어 */
const FISH: Path =
  "M-55,3C-56,-24 -30,-38 -5,-37C16,-36 28,-23 35,-12C40,-24 49,-33 56,-31C61,-28 55,-12 52,0C55,12 61,28 56,31C49,33 40,24 35,13C28,25 15,38 -6,38C-31,38 -54,28 -55,3Z";
const FIN: Path = "M-20,-33C-12,-49 9,-48 15,-29Z";
const GILL: Path = "M-23,-27C-13,-12 -13,14 -23,29";
const SCALES: Path = "M15,-25q7,6 0,12M26,-10q7,6 0,12M15,13q7,6 0,12M26,4q7,6 0,12";
const TAIL_LINES: Path = "M43,-6L51,-17M44,0L50,0M43,6L51,17";

const bunScale = (w: number): number => w / BUN;

function onBun(ctx: Ctx, w: number, draw: () => void): void {
  at(ctx, 0, BUN_DROP * bunScale(w), draw, bunScale(w));
}

/** 틀에 파인 붕어 자리 */
function drawHollow(ctx: Ctx, w: number): void {
  onBun(ctx, w, () => {
    line(ctx, "rgb(255 255 255 / 16%)", 4, FISH);
    fill(ctx, css(COLOR.hollow), FIN);
    fill(ctx, css(COLOR.hollow), FISH);
    line(ctx, "rgb(255 255 255 / 12%)", 2.6, `${GILL}${SCALES}${TAIL_LINES}`);
  });
}

/** 갓 부은 반죽. 아직 무늬가 찍히지 않았다 */
export function drawBatter(ctx: Ctx, w: number): void {
  onBun(ctx, w, () => {
    clay(
      ctx,
      0xfffaec,
      "M-48,3C-48,-20 -27,-30 -5,-29C16,-28 26,-15 34,-7C40,-16 46,-22 49,-20C51,-8 49,8 49,20C45,22 40,15 34,8C26,19 15,30 -6,30C-27,30 -48,22 -48,3Z",
      { shine: 0.9, lift: 1 },
    );
    fill(ctx, "rgb(255 255 255 / 90%)", ellipse(-22, -14, 11, 4));
    fill(ctx, "rgb(255 255 255 / 90%)", ellipse(8, -15, 4, 2.2));
  });
}

/** 머리가 왼쪽인 붕어빵. 얼굴까지 있고 속 무늬는 없다 */
export function drawBun(ctx: Ctx, w: number, color: number): void {
  // 탄 것은 어두운 선이 보이지 않아 재 같은 밝은 선을 쓴다
  const burnt = ((color >> 8) & 0xff) < 0x40;
  const ink = css(burnt ? 0x8a746c : mix(color, 0x5a2408, color === BUN_COLOR.under ? 0.32 : 0.5));
  const face = css(burnt ? 0xcbb7ad : 0x38190f);
  onBun(ctx, w, () => {
    clay(ctx, mix(color, 0x7a3208, 0.12), FIN, { lift: 1.4, depth: 3 });
    clay(ctx, color, FISH, {
      shine: burnt ? 0.5 : 0.42,
      inside: () => {
        line(ctx, css(mix(color, 0xfff6d0, burnt ? 0.25 : 0.55)), 1.8, "M-20.5,-27C-10.5,-12 -10.5,14 -20.5,29");
        line(ctx, ink, 2.8, GILL);
        line(ctx, ink, 2.4, `${SCALES}${TAIL_LINES}`);
        at(ctx, -37, -22, () => fill(ctx, "rgb(255 255 255 / 38%)", ellipse(0, 0, 11, 4.5)), 1, -0.5);
      },
    });
    fill(ctx, face, ellipse(-39, -5, 3.7, 4.6));
    if (!burnt) {
      fill(ctx, "#fff", ellipse(-40, -6.8, 1.4));
      fill(ctx, "rgb(255 110 80 / 55%)", ellipse(-31, 6, 4.8, 2.9));
    }
    line(ctx, face, 2.3, "M-48,8q4,4 8,1");
  });
}

const MARK: Record<FillingId, (ctx: Ctx, color: string) => void> = {
  redbean: (ctx, color) => {
    for (const [x, y] of [[0, -4.7], [-4.9, 3.7], [4.9, 3.7]] as const) {
      fill(ctx, color, ellipse(x, y, 3.8));
      fill(ctx, "rgb(255 255 255 / 55%)", ellipse(x - 1.1, y - 1.3, 1));
    }
  },
  custard: (ctx, color) => {
    for (const [tint, width] of [[css(mix(FILLING_COLOR.custard, 0x5a2408, 0.55)), 5.6], [color, 3.6]] as const) {
      line(ctx, tint, width, "M-7.5,-4c4,-6 9,6 15,0M-7.5,4c4,-6 9,6 15,0");
    }
  },
  sweetpotato: (ctx, color) => {
    fill(ctx, color, ellipse(0, 0, 5.2, 8.6));
    line(ctx, "rgb(255 255 255 / 60%)", 1.6, "M-1.4,-4v3");
  },
  mintchoco: (ctx, color) => line(ctx, color, 5.2, "M0,-6.4V6.4M-6.4,0H6.4"),
  cheese: (ctx, color) => {
    const wedge = "M0,-7.6L8,6H-8Z";
    line(ctx, color, 2.4, wedge);
    fill(ctx, color, wedge);
    fill(ctx, "rgb(255 255 255 / 75%)", ellipse(-1.2, 2.4, 1.7));
    fill(ctx, "rgb(255 255 255 / 75%)", ellipse(2.8, 3.8, 1.1));
  },
  secret: (ctx, color) => fill(ctx, color, star(0, 0.4, 9.2)),
};

/** 속재료 무늬. 색을 구분하지 못해도 모양으로 알 수 있어야 한다. size는 테두리까지의 폭이다. */
export function drawStamp(ctx: Ctx, size: number, filling: FillingId): void {
  const color = FILLING_COLOR[filling];
  at(ctx, 0, 0, () => {
    fill(ctx, css(mix(color, 0x30101c, 0.4)), ellipse(0, 0, 15));
    fill(ctx, css(0xfff8e8), ellipse(0, 0, 12.8));
    MARK[filling](ctx, css(color));
  }, size / 30);
}

/** 붕어빵 옆구리에 찍힌 무늬까지. facing이 -1이면 머리가 오른쪽이다 */
export function drawStampedBun(ctx: Ctx, w: number, color: number, filling: FillingId, facing: 1 | -1 = 1): void {
  ctx.save();
  ctx.scale(facing, 1);
  drawBun(ctx, w, color);
  ctx.restore();
  at(ctx, 5 * facing * bunScale(w), (BUN_DROP + 1) * bunScale(w), () => drawStamp(ctx, w * 0.3, filling));
}

/** 여러 칸을 묶은 쇠틀 한 판. 가운데가 (0, 0)이고 아래로 불빛이 샌다 */
export function drawGriddle(ctx: Ctx, w: number, h: number): void {
  for (const x of [-0.32, 0, 0.32]) {
    clay(ctx, COLOR.ironDark, box(x * w - 16, -h / 2 - 7, 32, 16, 6), { lift: 1.5 });
  }
  clay(ctx, COLOR.iron, box(-w / 2, -h / 2, w, h, 20), { depth: 6, lift: 4, shade: COLOR.ironDark });
}

/** 쇠틀 한 칸. 가운데가 (0, 0)이다 */
export function drawMoldCell(ctx: Ctx, w: number, h: number, bunWidth: number, facing: 1 | -1 = 1): void {
  const inner = box(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 15);
  fill(ctx, "rgb(255 255 255 / 13%)", box(-w / 2 + 2, -h / 2 + 3.4, w - 4, h - 4, 15));
  clay(ctx, 0x3d3e4c, inner, { lift: 0, depth: 0, shine: 0 });
  // 파인 안쪽은 위에 그늘이 진다
  ctx.save();
  ctx.clip(new Path2D(inner));
  const shade = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 + 16);
  shade.addColorStop(0, "rgb(12 10 20 / 60%)");
  shade.addColorStop(1, "rgb(12 10 20 / 0%)");
  ctx.fillStyle = shade;
  ctx.fillRect(-w / 2, -h / 2, w, 16);
  ctx.restore();
  // 뒤집은 붕어빵이 자국과 어긋나 보이지 않게 자국도 같은 쪽을 본다
  ctx.scale(facing, 1);
  drawHollow(ctx, bunWidth);
}

/** 부채가 있을 때 딱 좋은 붕어빵 위의 반짝임 */
export function drawSparkle(ctx: Ctx, size: number): void {
  const spark = (x: number, y: number, r: number): Path =>
    `M${x},${y - r}Q${x},${y} ${x + r},${y}Q${x},${y} ${x},${y + r}Q${x},${y} ${x - r},${y}Q${x},${y} ${x},${y - r}Z`;
  for (const [x, y, r] of [[-0.38, -0.27, 0.13], [0.4, -0.25, 0.09], [0.24, 0.31, 0.11]] as const) {
    glow(ctx, "#fff6b8", spark(x * size, y * size, r * size), 5);
  }
}

/** 속재료가 소복이 담긴 그릇. 가운데가 (0, 0), 폭 62쯤, 높이 50쯤이다 */
export function drawBowl(ctx: Ctx, scale: number, filling: FillingId): void {
  const color = FILLING_COLOR[filling];
  at(ctx, 0, 0, () => {
    clay(ctx, 0xf3e6d0, "M-30,-6C-29,17 -17,24 0,24C17,24 29,17 30,-6Z", {
      inside: () => line(ctx, css(color), 3.4, "M-31,3Q0,15 31,3"),
    });
    clay(ctx, COLOR.paper, ellipse(0, -7, 31, 11), { lift: 0.6, depth: 2 });
    clay(ctx, mix(color, 0x30101c, 0.2), ellipse(0, -8, 25.5, 8.4), { lift: 0, depth: 2, shine: 0 });
    clay(ctx, mix(color, 0xffffff, 0.1), "M-19,-8C-17,-20 -8,-26 -1,-21C6,-28 18,-19 19,-8C9,-2 -9,-2 -19,-8Z", { lift: 0.8, depth: 4 });
    fill(ctx, "rgb(255 255 255 / 40%)", ellipse(-7, -17, 5, 2));
  }, scale);
}
