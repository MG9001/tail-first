import { at, box, clay, ellipse, fill, FONT, glow, light, line, seeded, type Ctx } from "./clay";
import { drawStampedBun } from "./food";
import { BUN_COLOR, COLOR, css, mix } from "./palette";
import { drawMorak, drawPerson, lookOf, type MorakMood } from "./people";

const FAR = { wall: 0x1f2850, roof: 0x303a6b };
const NEAR = { wall: 0x2a3462, roof: 0x3d4a80 };
const WINDOW = "#ffcf6e";
const LAMP = "255 178 92";

function drawHouse(ctx: Ctx, x: number, top: number, w: number, ground: number, color: typeof FAR, lit: number): void {
  const eave = top + w * 0.27;
  fill(ctx, css(color.wall), box(x, eave - 4, w, ground - eave + 8));
  // 끝이 살짝 들린 기와지붕
  fill(ctx, css(color.roof), `M${x - w * 0.12},${eave + 3}Q${x + w * 0.07},${eave - 4} ${x + w * 0.16},${top}H${x + w * 0.84}Q${x + w * 0.93},${eave - 4} ${x + w * 1.12},${eave + 3}Z`);
  const tile = css(mix(color.roof, 0, 0.18));
  for (const t of [0.3, 0.45, 0.6, 0.75]) line(ctx, tile, 1.2, `M${x + w * t},${top + 4}L${x + w * (0.5 + (t - 0.5) * 1.35)},${eave - 1}`);
  line(ctx, css(mix(color.roof, 0xffffff, 0.24)), 2.6, `M${x + w * 0.16},${top}H${x + w * 0.84}`);
  const size = w * 0.21;
  [0.18, 0.6].forEach((dx, column) => {
    const [wx, wy] = [x + w * dx, eave + w * 0.13];
    const pane = box(wx, wy, size, size * 1.12, 3);
    if ((lit >> column) & 1) glow(ctx, WINDOW, pane, 7);
    else fill(ctx, css(mix(color.wall, 0, 0.32)), pane);
    line(ctx, css(mix(color.wall, 0, 0.2)), 1.7, `M${wx + size / 2},${wy}v${size * 1.12}M${wx},${wy + size * 0.56}h${size}`);
  });
}

/** 달이 뜬 겨울밤 골목. 땅은 ground에서 시작한다 */
export function drawAlley(ctx: Ctx, w: number, h: number, ground: number, moon: { x: number; y: number; r: number }): void {
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, css(COLOR.night));
  sky.addColorStop(0.6, css(COLOR.dusk));
  sky.addColorStop(1, css(0x6a4a6e));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  light(ctx, "255 240 196", moon.x, moon.y, moon.r * 4, 0.35);
  glow(ctx, css(0xfff0c4), ellipse(moon.x, moon.y, moon.r), 10);
  for (const [dx, dy, r] of [[-0.3, 0.2, 0.2], [0.32, -0.25, 0.14], [0.1, 0.5, 0.11]] as const) {
    fill(ctx, "rgb(196 150 90 / 22%)", ellipse(moon.x + dx * moon.r, moon.y + dy * moon.r, moon.r * r));
  }

  const rng = seeded(12);
  // 낮은 화면에서도 집이 달을 가리지 않는다
  const unit = Math.min(w / 3.9, 120, (ground - moon.y) * 0.62);
  const count = Math.ceil(w / unit) + 1;
  for (let i = 0; i < count; i++) drawHouse(ctx, (i - 0.6) * unit, ground - unit * (1.22 + rng() * 0.26), unit * 0.94, ground, FAR, 1 + Math.floor(rng() * 3));
  // 전봇대와 늘어진 전깃줄
  const pole = css(mix(FAR.wall, 0, 0.45));
  const [px, py] = [w * 0.66, ground - unit * 1.95];
  line(ctx, pole, unit * 0.05, `M${px},${py}V${ground}M${px - unit * 0.17},${py + unit * 0.12}h${unit * 0.34}`);
  line(ctx, pole, 1.4, `M-5,${py + unit * 0.24}Q${px * 0.5},${py + unit * 0.55} ${px},${py + unit * 0.12}Q${(px + w) / 2},${py + unit * 0.4} ${w + 5},${py + unit * 0.2}`);
  for (let i = 0; i < count; i++) drawHouse(ctx, (i - 0.12) * unit * 1.12, ground - unit * (0.68 + rng() * 0.2), unit * 0.92, ground, NEAR, 1 + Math.floor(rng() * 3));

  const snow = ctx.createLinearGradient(0, ground, 0, Math.max(h, ground + 1));
  snow.addColorStop(0, css(0x7680b4));
  snow.addColorStop(0.3, css(0x4c5890));
  snow.addColorStop(1, css(COLOR.dusk));
  ctx.fillStyle = snow;
  ctx.fill(new Path2D(`M-5,${ground + 3}Q${w * 0.25},${ground - 5} ${w * 0.5},${ground + 1}T${w + 5},${ground - 1}V${h + 5}H-5Z`));
  for (let i = 0; i < Math.round((w * h) / 4200); i++) {
    fill(ctx, `rgb(255 255 255 / ${30 + rng() * 55}%)`, ellipse(rng() * w, rng() * h, 0.8 + rng() * 1.5));
  }
}

/** 빨강과 크림이 번갈아 드리운 차양의 끝자락 */
export function drawAwning(ctx: Ctx, x: number, y: number, w: number, h: number, count = 10): void {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const left = x + i * step;
    const r = Math.min(step / 2, h);
    clay(ctx, i % 2 === 0 ? COLOR.red : 0xfbe9cd, `M${left},${y}h${step}v${h - r}a${step / 2},${r} 0 0 1 ${-step},0Z`, { lift: 2, depth: 4 });
  }
}

/** 줄에 매달린 알전구. (x, y)는 줄의 끝이다 */
function drawBulb(ctx: Ctx, x: number, y: number, scale = 1): void {
  at(ctx, x, y, () => {
    light(ctx, LAMP, 0, 10, 46, 0.5);
    line(ctx, css(COLOR.line), 2.2, "M0,-9V2");
    glow(ctx, "#ffe07a", ellipse(0, 9, 6, 7), 9);
    fill(ctx, "rgb(255 255 255 / 80%)", ellipse(-2, 6.5, 1.8, 2.4));
  }, scale);
}

/** 결이 보이는 나무판 */
export function drawWood(ctx: Ctx, x: number, y: number, w: number, h: number, color: number, radius = 4): void {
  clay(ctx, color, box(x, y, w, h, radius), {
    lift: 3,
    inside: () => {
      const grain = css(mix(color, 0x3a1408, 0.32));
      for (let row = y + 8; row < y + h; row += 12) {
        line(ctx, grain, 1.2, `M${x},${row}C${x + w * 0.3},${row - 4} ${x + w * 0.55},${row + 6} ${x + w},${row}`);
      }
    },
  });
}

/** 영업 화면의 배경. 위는 골목, counter부터는 수레의 상판이다 */
export function drawStage(ctx: Ctx, w: number, h: number, hud: number, counter: number): void {
  const room = counter - hud;
  drawAlley(ctx, w, counter + 10, counter + 6, { x: w * 0.83, y: hud + room * 0.24, r: Math.min(room * 0.1, 17) });
  for (const x of [0.17, 0.5, 0.83]) light(ctx, LAMP, w * x, hud + room * 0.45, room * 0.62, 0.3);

  ctx.fillStyle = css(COLOR.floor);
  ctx.fillRect(0, counter, w, h - counter);
  for (let y = counter + 46; y < h; y += 52) line(ctx, css(mix(COLOR.floor, 0x1a0804, 0.45)), 2, `M0,${y}H${w}`);
  drawWood(ctx, -8, counter - 3, w + 16, 20, COLOR.wood);

  const scallop = Math.min(room * 0.16, 32);
  const top = hud - 3;
  for (const x of [0.012, 0.335, 0.665, 0.988]) drawBulb(ctx, w * x, top + scallop + 6, Math.min(room / 220, 1));
  drawAwning(ctx, 0, top, w, scallop);
  clay(ctx, 0xb23a37, box(-12, -24, w + 24, hud + 24), { depth: 6, shine: 0 });
}

const cartPeople = (id: number): Parameters<typeof drawPerson>[3] => ({
  ...lookOf(id, null, null),
  mood: "happy",
  trait: null,
  pondering: false,
});

/** 붕어빵 수레와 모락이, 양옆의 손님. 가운데가 x, 바퀴가 닿는 땅이 ground다. 폭은 s의 세 배쯤이다 */
export function drawCart(ctx: Ctx, x: number, ground: number, s: number, mood: MorakMood): void {
  at(ctx, x, ground, () => {
    fill(ctx, "rgb(12 8 30 / 35%)", ellipse(0, -1, 150, 7));
    light(ctx, LAMP, 0, -96, 150, 0.6);
    for (const side of [-1, 1]) clay(ctx, COLOR.woodDark, box(side * 82 - 4.5, -160, 9, 112, 3), { depth: 3 });
    at(ctx, 0, -92, () => drawMorak(ctx, 0.98, mood));
    drawWood(ctx, -92, -68, 184, 52, COLOR.wood, 8);
    drawWood(ctx, -100, -76, 200, 13, 0xa8653a, 6);
    (["custard", "redbean", "mintchoco"] as const).forEach((filling, i) => {
      at(ctx, (i - 1) * 56, -41, () => drawStampedBun(ctx, 50, BUN_COLOR.perfect, filling));
    });
    for (const side of [-1, 1]) {
      clay(ctx, COLOR.woodDark, ellipse(side * 58, -12, 15));
      line(ctx, css(0xb07a4c), 2.4, `M${side * 58 - 10},-12h20M${side * 58},-22v20`);
      clay(ctx, COLOR.gold, ellipse(side * 58, -12, 4.5), { lift: 0.6, depth: 1.5 });
    }
    for (const side of [-1, 1]) drawBulb(ctx, side * 60, -136, 0.95);
    clay(ctx, 0xb23a37, "M-84,-190H84Q92,-190 95,-182L104,-156H-104L-95,-182Q-92,-190 -84,-190Z", { lift: 3 });
    drawAwning(ctx, -104, -158, 208, 22, 10);
    // 곰돌이 모자 아이와 뽀글머리 할머니
    at(ctx, -126, -58, () => drawPerson(ctx, 0.52, 48, cartPeople(1), true));
    at(ctx, 126, -62, () => drawPerson(ctx, 0.55, 52, cartPeople(0), true));
  }, s / 100);
}

/** 통통 튀는 글자로 쓴 게임 이름. 가운데가 (x, y), 전체 폭이 w다 */
export function drawLogo(ctx: Ctx, x: number, y: number, w: number): void {
  const size = w / 4.05;
  const letters = [
    ["꼬", -1.5, -0.42, -0.09],
    ["리", -0.52, -0.5, 0.05],
    ["부", 0.46, -0.44, -0.04],
    ["터", 1.44, -0.5, 0.08],
    ["한", -1.02, 0.56, -0.06],
    ["입", -0.02, 0.52, 0.06],
  ] as const;
  const outline = (width: number, color: string, dy: number): void => {
    for (const [letter, dx, row, tilt] of letters) {
      at(ctx, x + dx * size, y + row * size * 1.04 + dy, () => {
        ctx.font = `700 ${size}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.strokeText(letter, 0, 0);
      }, 1, tilt);
    }
  };
  outline(size * 0.36, css(0x3a1620), size * 0.07);
  outline(size * 0.32, css(0x7a2f22), 0);
  letters.forEach(([letter, dx, row, tilt], i) => {
    at(ctx, x + dx * size, y + row * size * 1.04, () => {
      const face = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
      const [top, bottom] = i < 4 ? [0xfffaf0, 0xffdf9e] : [0xffd75e, 0xff9a2e];
      face.addColorStop(0, css(top));
      face.addColorStop(1, css(bottom));
      ctx.font = `700 ${size}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = face;
      ctx.fillText(letter, 0, 0);
    }, 1, tilt);
  });
  at(ctx, x + size * 1.2, y + size * 0.56, () => drawBittenBun(ctx, size * 1.25), 1, -0.12);
}

/** 꼬리를 한입 베어 문 붕어빵 */
function drawBittenBun(ctx: Ctx, w: number): void {
  const bite = "M-200,-200H200V200H-200Z";
  ctx.save();
  const mouth = [ellipse(w * 0.5, -w * 0.18, w * 0.13), ellipse(w * 0.44, 0, w * 0.12), ellipse(w * 0.5, w * 0.2, w * 0.14)];
  for (const hole of mouth) ctx.clip(new Path2D(`${bite}${hole}`), "evenodd");
  drawStampedBun(ctx, w, BUN_COLOR.perfect, "redbean");
  ctx.restore();
  for (const [dx, dy, r] of [[0.47, -0.07, 0.026], [0.55, 0.06, 0.02], [0.5, 0.16, 0.016]] as const) {
    fill(ctx, css(BUN_COLOR.light), ellipse(w * dx, w * dy, w * r));
  }
}

/** 앱 아이콘. 중요한 그림은 가운데 80% 원 안에 있어 둥글게 잘려도 보인다 */
export function drawIcon(ctx: Ctx, size: number): void {
  at(ctx, 0, 0, () => {
    const back = ctx.createLinearGradient(0, 0, 0, 100);
    back.addColorStop(0, css(COLOR.dusk));
    back.addColorStop(1, css(0x7a4a68));
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, 100, 100);
    light(ctx, LAMP, 50, 54, 52, 0.95);
    for (const [x, y, r] of [[14, 20, 1.6], [84, 15, 2], [90, 60, 1.5], [9, 66, 1.8], [30, 9, 1.3], [70, 91, 1.6], [22, 90, 1.3]] as const) {
      fill(ctx, "rgb(255 255 255 / 80%)", ellipse(x, y, r));
    }
    at(ctx, 50, 38, () => drawMorak(ctx, 0.6, "joy"));
    at(ctx, 50, 64, () => drawStampedBun(ctx, 66, BUN_COLOR.perfect, "redbean"), 1, -0.08);
  }, size / 100);
}
