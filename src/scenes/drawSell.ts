import type Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import type { Order, TraitId } from "../core/orders";
import { isPondering, patienceRatio, type Customer } from "../core/shift";
import { COLOR, panel, stamp, star, type G } from "./draw";
import type { Rect } from "./view";
import { ALLEY_AVATAR, avatarShapes, type Shape } from "../ui/avatarShapes";

const HEART = 0xe2574c;
const SKIN = 0xf3cfa4;
const WHITE = 0xffffff;
/** 일반 손님의 옷 색. 단골의 주황 목도리와 헷갈리지 않게 주황은 뺀다. */
const CLOTHES = [0x5b7db1, 0x6f9e7d, 0xb56576, 0x8a6fa8, 0x4f9aa3] as const;
const REGULAR_CLOTHES = COLOR.brown;

const LOW_PATIENCE = 1 / 3;
const HALF_PATIENCE = 2 / 3;
const PATIENCE_COLOR = { high: 0x7cc08a, middle: 0xf7c53b, low: HEART } as const;

/** 생명 그림 오른쪽에 숫자를 쓸 자리 */
const LIVES_NUMBER_WIDTH = 30;

export const livesNumber = (r: Rect): Rect => ({
  x: r.x + r.w - LIVES_NUMBER_WIDTH,
  y: r.y,
  w: LIVES_NUMBER_WIDTH,
  h: r.h,
});

/** 남은 생명은 꽉 찬 하트, 잃은 생명은 속이 빈 하트다. */
export function drawHearts(g: G, r: Rect, left: number, total: number): void {
  const slot = (r.w - LIVES_NUMBER_WIDTH) / total;
  const size = Math.min(slot * 0.88, r.h * 0.5);
  for (let i = 0; i < total; i++) {
    const x = r.x + slot * (i + 0.5);
    const y = r.y + r.h / 2;
    heart(g, x, y, size, i < left ? HEART : COLOR.iron);
    if (i >= left) heart(g, x, y, size * 0.7, COLOR.night);
  }
}

function heart(g: G, x: number, y: number, size: number, color: number): void {
  g.fillStyle(color);
  g.fillCircle(x - size * 0.25, y - size * 0.15, size * 0.27);
  g.fillCircle(x + size * 0.25, y - size * 0.15, size * 0.27);
  g.fillRect(x - size * 0.25, y - size * 0.15, size * 0.5, size * 0.2);
  g.fillTriangle(x - size * 0.44, y + size * 0.04, x + size * 0.44, y + size * 0.04, x, y + size * 0.48);
}

const PAD = 4;
const NAME_HEIGHT = 18;
const BAR_HEIGHT = 7;
const TAIL_HEIGHT = 6;

export interface SeatParts {
  bubble: Rect;
  face: { x: number; y: number; r: number };
  bar: Rect;
  /** 단골 이름을 쓸 자리 */
  name: Rect;
}

/** 손님 자리 안의 위치. 위에서부터 말풍선, 얼굴과 몸, 인내심 막대, 이름이다. */
export function seatParts(r: Rect): SeatParts {
  const w = r.w - PAD * 2;
  const bubble: Rect = { x: r.x + PAD, y: r.y + PAD, w, h: Math.min(r.h * 0.27, 44) };
  const name: Rect = { x: r.x, y: r.y + r.h - NAME_HEIGHT, w: r.w, h: NAME_HEIGHT };
  const bar: Rect = { x: r.x + PAD, y: name.y - BAR_HEIGHT, w, h: BAR_HEIGHT };
  const top = bubble.y + bubble.h + TAIL_HEIGHT;
  const radius = Math.min((bar.y - top) * 0.37, r.w * 0.21);
  return { bubble, face: { x: r.x + r.w / 2, y: top + radius, r: radius }, bar, name };
}

export interface BubbleItem {
  filling: FillingId;
  count: number;
  /** 무늬의 가운데 */
  x: number;
  y: number;
  size: number;
}

/** 16px "×2"가 들어가는 폭 */
export const COUNT_WIDTH = 22;
const COUNT_GAP = 2;
const ITEM_GAP = 6;
/** stamp의 바깥 원과 테두리까지 잰 반지름. size에 곱한다 */
const STAMP_RADIUS = 0.62;

/** 개수 글자의 왼쪽 끝. 세로 가운데는 무늬와 같다. */
export const countLeft = (item: BubbleItem): number =>
  item.x + item.size * STAMP_RADIUS + COUNT_GAP;

/** 말풍선에 그릴 무늬. 개수 글자는 장면이 countLeft 자리에 쓴다. */
export function bubbleItems(r: Rect, order: Order): BubbleItem[] {
  const { bubble } = seatParts(r);
  const kinds = BALANCE.fillings.flatMap(({ id }) => {
    const count = order[id];
    return count === undefined ? [] : [{ filling: id, count }];
  });
  const { maxKindsPerOrder } = BALANCE.customers;
  const slot = (bubble.w - PAD * 2 - ITEM_GAP * (maxKindsPerOrder - 1)) / maxKindsPerOrder;
  const size = Math.min((slot - COUNT_GAP - COUNT_WIDTH) / (STAMP_RADIUS * 2), bubble.h * 0.7);
  const itemWidth = size * STAMP_RADIUS * 2 + COUNT_GAP + COUNT_WIDTH;
  const width = itemWidth * kinds.length + ITEM_GAP * (kinds.length - 1);
  const left = bubble.x + (bubble.w - width) / 2;
  return kinds.map((kind, i) => ({
    ...kind,
    x: left + i * (itemWidth + ITEM_GAP) + size * STAMP_RADIUS,
    y: bubble.y + bubble.h / 2,
    size,
  }));
}

type Mood = "calm" | "worried" | "happy" | "gloomy";

function moodOf(customer: Customer): Mood {
  if (customer.servedFor !== null) return customer.gotUnder ? "gloomy" : "happy";
  return patienceRatio(customer) < LOW_PATIENCE ? "worried" : "calm";
}

/** 손님 한 명. 자리 바탕과 글자(개수, 단골 이름)는 장면이 맡는다. */
export function drawCustomer(g: G, r: Rect, customer: Customer): void {
  const { bubble, face, bar } = seatParts(r);
  const mood = moodOf(customer);
  const pondering = isPondering(customer);

  const { regular } = customer;
  const look = regular && avatarShapes(regular.avatar ?? ALLEY_AVATAR, regular.birthday);

  look?.back.forEach((shape) => drawShape(g, face, shape));
  drawBody(g, face, bar.y, customer);
  g.fillStyle(SKIN).fillCircle(face.x, face.y, face.r);
  drawEyes(g, face, mood, pondering);
  if (mood === "calm" || mood === "worried") drawBrows(g, face, customer.trait);
  drawMouth(g, face, mood, customer.trait === "chatty");
  look?.front.forEach((shape) => drawShape(g, face, shape));
  drawProp(g, r, face, customer);

  if (customer.servedFor === null) {
    drawBubble(g, bubble, face, pondering);
    for (const item of bubbleItems(r, customer.remaining)) {
      stamp(g, item.x, item.y, item.size, item.filling);
    }
    drawPatience(g, bar, patienceRatio(customer));
  }
}

type Face = SeatParts["face"];

function drawBody(g: G, { x, y, r }: Face, bottom: number, { id, regular }: Customer): void {
  const top = y + r * 0.8;
  const color = regular === null ? CLOTHES[id % CLOTHES.length]! : REGULAR_CLOTHES;
  g.fillStyle(color).fillRoundedRect(x - r * 1.1, top, r * 2.2, bottom - 2 - top, {
    tl: r * 0.5,
    tr: r * 0.5,
    bl: 0,
    br: 0,
  });
}

/** 얼굴 기준 좌표의 도형을 자리에 맞춰 그린다. */
function drawShape(g: G, { x, y, r }: Face, shape: Shape): void {
  if (shape.line === undefined) g.fillStyle(shape.color);
  else g.lineStyle(shape.line * r, shape.color);
  const outline = shape.line !== undefined;
  switch (shape.kind) {
    case "circle": {
      const [cx, cy, radius] = [x + shape.x * r, y + shape.y * r, shape.r * r];
      if (outline) g.strokeCircle(cx, cy, radius);
      else g.fillCircle(cx, cy, radius);
      break;
    }
    case "rect": {
      const box = [x + shape.x * r, y + shape.y * r, shape.w * r, shape.h * r, shape.radius * r] as const;
      if (outline) g.strokeRoundedRect(...box);
      else g.fillRoundedRect(...box);
      break;
    }
    case "poly":
      g.fillPoints(
        shape.points.map(([px, py]) => ({ x: x + px * r, y: y + py * r }) as Phaser.Math.Vector2),
        true,
      );
  }
}

function drawEyes(g: G, { x, y, r }: Face, mood: Mood, pondering: boolean): void {
  const eyeY = y - r * 0.12;
  for (const side of [-1, 1]) {
    const eyeX = x + side * r * 0.38;
    if (mood === "happy") {
      // 웃으면 감은 눈이 위로 휜다
      arc(g, eyeX, eyeY + r * 0.08, r * 0.17, Math.PI, Math.PI * 2, r * 0.1);
    } else if (mood === "gloomy") {
      // 시무룩하면 눈꼬리가 바깥으로 처진다
      line(g, eyeX - side * r * 0.17, eyeY - r * 0.06, eyeX + side * r * 0.17, eyeY + r * 0.1, r * 0.1);
    } else {
      g.fillStyle(WHITE).fillCircle(eyeX, eyeY, r * 0.23);
      g.fillStyle(COLOR.ironDark).fillCircle(eyeX, eyeY - (pondering ? r * 0.12 : 0), r * 0.12);
    }
  }
}

function drawBrows(g: G, { x, y, r }: Face, trait: TraitId | null): void {
  const browY = y - r * 0.5;
  const thick = r * 0.12;
  if (trait === "hasty") {
    for (const side of [-1, 1]) {
      line(g, x + side * r * 0.12, browY + r * 0.12, x + side * r * 0.62, browY - r * 0.16, thick);
    }
  } else if (trait === "fickle") {
    line(g, x - r * 0.6, browY + r * 0.08, x - r * 0.16, browY + r * 0.08, thick);
    arc(g, x + r * 0.4, browY + r * 0.06, r * 0.26, Math.PI * 1.1, Math.PI * 1.9, thick);
  }
}

function drawMouth(g: G, { x, y, r }: Face, mood: Mood, chatty: boolean): void {
  const mouthY = y + r * 0.42;
  const thick = r * 0.1;
  if (mood === "happy") {
    halfDisc(g, x, mouthY - r * 0.08, r * 0.36, 1);
  } else if (mood === "gloomy") {
    arc(g, x, mouthY + r * 0.22, r * 0.24, Math.PI * 1.15, Math.PI * 1.85, thick);
  } else if (chatty) {
    // 수다쟁이는 기다리는 동안에도 입을 크게 벌린다. 지치면 벌린 입이 처진다.
    if (mood === "worried") halfDisc(g, x, mouthY + r * 0.2, r * 0.3, -1);
    else g.fillStyle(COLOR.ironDark).fillEllipse(x, mouthY + r * 0.03, r * 0.46, r * 0.54);
  } else if (mood === "worried") {
    arc(g, x, mouthY + r * 0.3, r * 0.34, Math.PI * 1.15, Math.PI * 1.85, thick);
  } else {
    line(g, x - r * 0.22, mouthY, x + r * 0.22, mouthY, thick);
  }
}

/** 단골은 얼굴 왼쪽에 별표, 성격이 있는 주민은 오른쪽에 소품을 둔다. */
function drawProp(g: G, seat: Rect, { x, y, r }: Face, { regular, trait }: Customer): void {
  const room = seat.w / 2 - r;
  const offset = r + room / 2;
  const size = Math.min(room * 0.7, 26);
  if (regular !== null) {
    g.fillStyle(COLOR.cream).fillPoints(star(x - offset, y, size * 0.55), true);
  }
  if (trait === "hasty") watch(g, x + offset, y, size);
  else if (trait === "fickle") questionMark(g, x + offset, y, size);
  else if (trait === "chatty") teacup(g, x + offset, y, size);
}

function watch(g: G, x: number, y: number, size: number): void {
  g.fillStyle(COLOR.brown).fillRect(x - size * 0.2, y - size * 0.65, size * 0.4, size * 1.3);
  g.fillStyle(COLOR.ironDark).fillCircle(x, y, size * 0.42);
  g.fillStyle(COLOR.cream).fillCircle(x, y, size * 0.33);
  line(g, x, y, x, y - size * 0.24, size * 0.09);
  line(g, x, y, x + size * 0.17, y + size * 0.08, size * 0.09);
}

function questionMark(g: G, x: number, y: number, size: number): void {
  const tilt = 0.3;
  const at = (dx: number, dy: number): { x: number; y: number } => ({
    x: x + (dx * Math.cos(tilt) - dy * Math.sin(tilt)) * size,
    y: y + (dx * Math.sin(tilt) + dy * Math.cos(tilt)) * size,
  });
  const thick = size * 0.17;
  const hook = at(0, -0.28);
  const neck = at(0, 0);
  const end = at(0, 0.2);
  const dot = at(0, 0.5);
  arc(g, hook.x, hook.y, size * 0.28, Math.PI + tilt, Math.PI * 2.5 + tilt, thick, COLOR.cream);
  line(g, neck.x, neck.y, end.x, end.y, thick, COLOR.cream);
  g.fillStyle(COLOR.cream).fillCircle(dot.x, dot.y, size * 0.11);
}

function teacup(g: G, x: number, y: number, size: number): void {
  const w = size * 0.7;
  const left = x - size * 0.45;
  const top = y - size * 0.25;
  g.lineStyle(size * 0.1, COLOR.cream).strokeCircle(left + w, y - size * 0.02, size * 0.17);
  g.fillStyle(COLOR.cream);
  g.fillRoundedRect(left, top, w, size * 0.55, { tl: 0, tr: 0, bl: size * 0.25, br: size * 0.25 });
  g.fillRect(left - size * 0.08, top + size * 0.62, w + size * 0.16, size * 0.1);
  g.fillStyle(COLOR.brown).fillRect(left + size * 0.07, top + size * 0.06, w - size * 0.14, size * 0.1);
}

function drawBubble(g: G, r: Rect, face: Face, pondering: boolean): void {
  const bottom = r.y + r.h;
  g.fillStyle(WHITE).fillTriangle(face.x - 6, bottom - 1, face.x + 6, bottom - 1, face.x, bottom + TAIL_HEIGHT - 1);
  panel(g, r, WHITE, 10);
  if (pondering) {
    g.lineStyle(3, COLOR.light).strokeRoundedRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 9);
  }
}

function drawPatience(g: G, r: Rect, ratio: number): void {
  const { high, middle, low } = PATIENCE_COLOR;
  const color = ratio < LOW_PATIENCE ? low : ratio < HALF_PATIENCE ? middle : high;
  g.fillStyle(COLOR.ironDark).fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle(color).fillRect(r.x + 1, r.y + 1, (r.w - 2) * ratio, r.h - 2);
}

function line(
  g: G,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  color: number = COLOR.ironDark,
): void {
  g.lineStyle(thickness, color).lineBetween(x1, y1, x2, y2);
}

function arc(
  g: G,
  x: number,
  y: number,
  radius: number,
  from: number,
  to: number,
  thickness: number,
  color: number = COLOR.ironDark,
): void {
  g.lineStyle(thickness, color).beginPath();
  g.arc(x, y, radius, from, to).strokePath();
}

/** 벌린 입. direction이 1이면 아래로, -1이면 위로 둥글다. */
function halfDisc(g: G, x: number, y: number, radius: number, direction: 1 | -1): void {
  g.fillStyle(COLOR.ironDark).beginPath();
  g.arc(x, y, radius, direction === 1 ? 0 : Math.PI, direction === 1 ? Math.PI : Math.PI * 2);
  g.fillPath();
}
