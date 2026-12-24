import { bakeColor, COLOR, css } from "./palette";
import { BALANCE } from "../config/balance";
import { drawStampedBun } from "./food";
import { drawMorak, type MorakMood } from "./people";
import { box, circle, fill, FONT, grainTile, paper, poly, seeded, stroke, type Ctx } from "./paper";

const FAR_ROOF = 0x2a3860;
const NEAR_ROOF = 0x34436d;
const WALL = 0x273353;
const WINDOW = 0xf7b45c;
const PLANK = 0x6b4029;
const PLANK_DARK = 0x56321f;
const RED = 0xc9483f;

function grainOver(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = ctx.createPattern(grainTile(), "repeat")!;
  ctx.fillRect(0, 0, w * 2, h * 2);
  ctx.restore();
}

/** 달무리가 뜬 겨울밤 골목. 땅은 ground에서 시작한다 */
export function drawAlley(ctx: Ctx, w: number, h: number, ground: number, moon: { x: number; y: number; r: number }): void {
  ctx.fillStyle = css(COLOR.night);
  ctx.fillRect(0, 0, w, h);
  // 달무리: 겹쳐 놓은 옅은 원
  for (const [scale, alpha] of [[3.4, 0.05], [2.5, 0.07], [1.7, 0.1]] as const) {
    fill(ctx, `rgb(255 243 220 / ${alpha * 100}%)`, circle(moon.x, moon.y, moon.r * scale));
  }
  paper(ctx, COLOR.cream, circle(moon.x, moon.y, moon.r));
  fill(ctx, "rgb(168 94 42 / 14%)", circle(moon.x - moon.r * 0.3, moon.y + moon.r * 0.2, moon.r * 0.22));
  fill(ctx, "rgb(168 94 42 / 12%)", circle(moon.x + moon.r * 0.32, moon.y - moon.r * 0.25, moon.r * 0.15));

  const rng = seeded(12);
  const house = (x: number, top: number, width: number, roof: number, lit: number): void => {
    paper(ctx, WALL, box(x + width * 0.08, top + width * 0.24, width * 0.84, ground - top), 1, { lift: 2 });
    paper(ctx, roof, poly([x - width * 0.04, top + width * 0.3], [x + width * 0.2, top], [x + width * 0.8, top], [x + width * 1.04, top + width * 0.3]), 1, { lift: 2 });
    const size = width * 0.2;
    for (const [column, dx] of [0.22, 0.58].entries()) {
      const on = (lit >> column) & 1;
      const [wx, wy] = [x + width * dx, top + width * 0.42];
      paper(ctx, on ? WINDOW : 0x1b2540, box(wx, wy, size, size * 1.1, 2), 1, { lift: 0.5 });
      stroke(ctx, "rgb(20 28 48 / 60%)", 1.2, (c) => {
        c.moveTo(wx + size / 2, wy);
        c.lineTo(wx + size / 2, wy + size * 1.1);
        c.moveTo(wx, wy + size * 0.55);
        c.lineTo(wx + size, wy + size * 0.55);
      });
    }
  };
  // 낮은 화면에서도 집이 달을 가리지 않는다
  const unit = Math.min(w / 4, 120, (ground - moon.y) * 0.6);
  const count = Math.ceil(w / unit) + 1;
  for (let i = 0; i < count; i++) house((i - 0.6) * unit, ground - unit * (1.15 + rng() * 0.3), unit, FAR_ROOF, Math.floor(rng() * 4));
  for (let i = 0; i < count; i++) house((i - 0.1) * unit, ground - unit * (0.62 + rng() * 0.22), unit * 0.9, NEAR_ROOF, 1 + Math.floor(rng() * 3));

  paper(ctx, 0x3a4a74, box(-4, ground - 3, w + 8, h - ground + 10), 1, { lift: 2 });
  for (let i = 0; i < Math.round((w * h) / 5200); i++) {
    fill(ctx, `rgb(255 255 255 / ${30 + rng() * 50}%)`, circle(rng() * w, rng() * h, 0.8 + rng() * 1.3));
  }
  grainOver(ctx, w, h);
}

/** 주황과 크림이 번갈아 드리운 차양의 끝자락 */
export function drawAwning(ctx: Ctx, x: number, y: number, w: number, h: number, count = 9): void {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    paper(ctx, i % 2 === 0 ? COLOR.light : COLOR.cream, box(x + i * step, y, step, h, [0, 0, step / 2, step / 2]), 1, { lift: 1.5 });
  }
}

/** 나무판을 이어 붙인 수레의 앞판이나 상판 */
export function drawPlanks(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  paper(ctx, PLANK, box(x, y, w, h), 1, { lift: 3 });
  const rng = seeded(4);
  for (let top = y + 46; top < y + h; top += 46) {
    stroke(ctx, "rgb(30 14 6 / 45%)", 1.5, (c) => {
      c.moveTo(x, top);
      c.lineTo(x + w, top);
    });
  }
  for (let i = 0; i < h / 14; i++) {
    const [gx, gy, length] = [x + rng() * w, y + 6 + rng() * h, 20 + rng() * 50];
    stroke(ctx, "rgb(30 14 6 / 16%)", 1, (c) => {
      c.moveTo(gx, gy);
      c.quadraticCurveTo(gx + length / 2, gy + 3, gx + length, gy);
    });
  }
}

/** 영업 화면의 배경. 위는 골목, counter부터는 수레의 상판이다 */
export function drawStage(ctx: Ctx, w: number, h: number, hud: number, counter: number): void {
  const room = counter - hud;
  drawAlley(ctx, w, counter + 4, counter - room * 0.06, { x: w * 0.8, y: hud + room * 0.24, r: Math.min(room * 0.12, 22) });
  fill(ctx, "rgb(20 28 48 / 30%)", box(0, 0, w, counter));
  drawAwning(ctx, 0, hud - 4, w, 12, 13);
  paper(ctx, COLOR.panel, box(-4, -4, w + 8, hud + 2), 1, { lift: 2 });
  drawPlanks(ctx, -4, counter, w + 8, h - counter + 8);
  paper(ctx, 0x8a5636, box(-4, counter - 3, w + 8, 7), 1, { lift: 2 });
}

/** 붕어빵 수레와 모락이. 가운데가 x, 바퀴가 닿는 땅이 ground다. 폭은 s의 두 배쯤이다 */
export function drawCart(ctx: Ctx, x: number, ground: number, s: number, mood: MorakMood): void {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(s / 100, s / 100);
  // 전구 불빛
  for (const [r, a] of [[104, 7], [78, 9], [50, 12]] as const) fill(ctx, `rgb(242 140 56 / ${a}%)`, circle(0, -106, r));
  for (const side of [-1, 1]) paper(ctx, PLANK_DARK, box(side * 82 - 4, -152, 8, 110, 2));
  ctx.save();
  ctx.translate(0, -88);
  drawMorak(ctx, 27, mood);
  ctx.restore();
  drawPlanks(ctx, -90, -66, 180, 50);
  paper(ctx, 0x8a5636, box(-97, -72, 194, 10, 3), 1, { lift: 2 });
  const { perfectFrom, perfectTo } = BALANCE.doneness;
  const golden = bakeColor(perfectFrom + 1, perfectTo);
  (["redbean", "custard", "mintchoco"] as const).forEach((filling, i) => {
    ctx.save();
    ctx.translate((i - 1) * 54, -42);
    drawStampedBun(ctx, 46, golden, filling);
    ctx.restore();
  });
  for (const side of [-1, 1]) {
    paper(ctx, PLANK_DARK, circle(side * 58, -11, 15));
    paper(ctx, 0x8a5636, circle(side * 58, -11, 6));
  }
  paper(ctx, RED, poly([-98, -150], [-84, -178], [84, -178], [98, -150]), 1, { lift: 3 });
  drawAwning(ctx, -98, -152, 196, 17, 9);
  for (const side of [-1, 1]) {
    stroke(ctx, css(COLOR.ironDark), 1.5, (c) => {
      c.moveTo(side * 62, -140);
      c.lineTo(side * 62, -124);
    });
    fill(ctx, "rgb(247 197 59 / 28%)", circle(side * 62, -115, 17));
    paper(ctx, 0xf7c53b, circle(side * 62, -116, 8));
  }
  ctx.restore();
}

/** 종이 조각마다 한 글자씩 붙인 게임 이름. 가운데가 (x, y), 전체 폭이 w다 */
export function drawLogo(ctx: Ctx, x: number, y: number, w: number): void {
  const lines = ["꼬리부터", "한입"];
  const size = w / 4.5;
  const colors = [COLOR.light, COLOR.cream, COLOR.brown, COLOR.cream, COLOR.cream, COLOR.light];
  const tilt = [-0.07, 0.05, -0.03, 0.07, -0.05, 0.06];
  let n = 0;
  lines.forEach((line, row) => {
    [...line].forEach((letter, i) => {
      const color = colors[n]!;
      const cx = x + (i - (line.length - 1) / 2) * size * 1.08 + (row === 1 ? size * 0.1 : 0);
      ctx.save();
      ctx.translate(cx, y + (row - 0.5) * size * 1.12);
      ctx.rotate(tilt[n]!);
      paper(ctx, color, box(-size / 2, -size / 2, size, size, size * 0.14), 1, { lift: 3, edge: 1.4 });
      ctx.fillStyle = css(color === COLOR.brown ? COLOR.cream : COLOR.ironDark);
      ctx.font = `800 ${size * 0.72}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(letter, 0, size * 0.04);
      ctx.restore();
      n++;
    });
  });
}

/** 앱 아이콘. 중요한 그림은 가운데 80% 원 안에 있어 둥글게 잘려도 보인다 */
export function drawIcon(ctx: Ctx, size: number): void {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = css(COLOR.night);
  ctx.fillRect(0, 0, 100, 100);
  for (const [r, a] of [[46, 10], [37, 12]] as const) fill(ctx, `rgb(255 243 220 / ${a}%)`, circle(50, 48, r));
  paper(ctx, COLOR.light, circle(50, 48, 29), 0.5, { lift: 2 });
  ctx.translate(50, 60);
  ctx.save();
  ctx.translate(0, -19);
  drawMorak(ctx, 14, "joy");
  ctx.restore();
  const { perfectFrom, perfectTo } = BALANCE.doneness;
  ctx.rotate(-0.08);
  drawStampedBun(ctx, 60, bakeColor(perfectFrom + 1, perfectTo), "redbean");
  ctx.restore();
}
