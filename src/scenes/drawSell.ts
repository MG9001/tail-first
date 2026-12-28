import { BALANCE, type FillingId } from "../config/balance";
import { bakeColor, BUN_COLOR, COLOR, css } from "../art/palette";
import {
  BUN_RATIO,
  drawBatter,
  drawBowl,
  drawGriddle,
  drawMoldCell,
  drawSparkle,
  drawStamp,
  drawStampedBun,
} from "../art/food";
import { box, clay, fill, type Ctx } from "../art/clay";
import { alleyProp, drawPerson, drawProp, drawStar, lookOf, PERSON, type Mood } from "../art/people";
import { drawBubble, drawCard, drawCount, drawHeart, drawOutline, drawRack } from "../art/props";
import { judgeSide, type Grade, type Mold } from "../core/baking";
import type { Order } from "../core/orders";
import { isPondering, patienceRatio, type Customer } from "../core/shift";
import type { Layer, Pose } from "./layer";
import type { Rect } from "./view";

const LOW_PATIENCE = 1 / 3;
const HALF_PATIENCE = 2 / 3;
const PATIENCE_COLOR = { high: 0x5cbf7a, middle: 0xffb833, low: 0xf0523f } as const;

/** 그림자가 잘리지 않게 그림마다 두는 여백 */
const EDGE = 12;

/** 생명 그림 오른쪽에 숫자를 쓸 자리 */
const LIVES_NUMBER_WIDTH = 30;
const LIVES_PAD = 8;

export const livesNumber = (r: Rect): Rect => ({
  x: r.x + r.w - LIVES_NUMBER_WIDTH - 2,
  y: r.y,
  w: LIVES_NUMBER_WIDTH,
  h: r.h,
});

const PAD = 4;
const NAME_HEIGHT = 20;
const BAR_HEIGHT = 6;
/** 말풍선 아래쪽에 인내심 막대가 들어가는 높이 */
const BAR_ROOM = 12;
const TAIL_HEIGHT = 8;
/** 조리대가 손님 자리로 올라오는 높이. 이름표가 이 앞판에 걸린다 */
export const COUNTER_RISE = 14;

export interface SeatParts {
  bubble: Rect;
  /** scale은 사람 그림의 배율이다 */
  face: { x: number; y: number; r: number; scale: number };
  bar: Rect;
  /** 단골 이름을 쓸 자리 */
  name: Rect;
}

/** 손님 자리 안의 위치. 위에서부터 인내심 막대가 든 말풍선, 얼굴과 몸, 조리대에 걸린 이름표다. */
export function seatParts(r: Rect): SeatParts {
  const w = r.w - PAD * 2;
  // 긴 화면에서는 차양과 전구 아래로 내려온다
  const drop = Math.min(Math.max(r.h - 130, 0) * 0.36, 30);
  const bubble: Rect = { x: r.x + PAD, y: r.y + PAD + drop, w, h: Math.min(r.h * 0.31, 48) };
  const bar: Rect = { x: bubble.x + 10, y: bubble.y + bubble.h - BAR_ROOM + 1, w: w - 20, h: BAR_HEIGHT };
  const name: Rect = { x: r.x + PAD, y: r.y + r.h - NAME_HEIGHT, w, h: NAME_HEIGHT };
  const top = bubble.y + bubble.h + 2;
  const counter = r.y + r.h - COUNTER_RISE;
  // 머리 끝부터 조리대에 올린 손까지 들어간다. 낮은 화면에서는 몸이 조리대에 더 가린다
  const scale = Math.min((counter - top) / 126, (r.w + 6) / (PERSON.halfWidth * 2));
  const y = Math.max(top + 52 * scale, counter - PERSON.hands * scale - 4);
  return { bubble, face: { x: r.x + r.w / 2, y, r: PERSON.chin * scale, scale }, bar, name };
}

export interface BubbleItem {
  filling: FillingId;
  count: number;
  /** 무늬의 가운데 */
  x: number;
  y: number;
  size: number;
  /** 개수 글자가 들어가는 폭 */
  countWidth: number;
}

/** 18px "2"가 들어가는 폭 */
const COUNT_WIDTH = 14;
const NARROW_COUNT_WIDTH = 11;
const COUNT_GAP = 3;
const ITEM_GAP = 6;
/** 하드 난이도처럼 자리가 이보다 좁으면 간격을 줄인다 */
const NARROW_SEAT = 110;
/** size는 테두리까지의 폭이다 */
const STAMP_RADIUS = 0.5;

/** 개수 글자의 왼쪽 끝. 세로 가운데는 무늬와 같다. */
export const countLeft = (item: BubbleItem): number =>
  item.x + item.size * STAMP_RADIUS + COUNT_GAP;

const isNarrow = (seat: Rect): boolean => seat.w < NARROW_SEAT;

/** 말풍선에 그릴 무늬. 개수 글자는 장면이 countLeft 자리에 쓴다. */
export function bubbleItems(r: Rect, order: Order): BubbleItem[] {
  const { bubble } = seatParts(r);
  const kinds = BALANCE.fillings.flatMap(({ id }) => {
    const count = order[id];
    return count === undefined ? [] : [{ filling: id, count }];
  });
  const [countWidth, pad, gap] = isNarrow(r)
    ? [NARROW_COUNT_WIDTH, PAD / 2, ITEM_GAP - 2]
    : [COUNT_WIDTH, PAD, ITEM_GAP];
  const { maxKindsPerOrder } = BALANCE.customers;
  const slot = (bubble.w - pad * 2 - gap * (maxKindsPerOrder - 1)) / maxKindsPerOrder;
  const size = Math.min((slot - COUNT_GAP - countWidth) / (STAMP_RADIUS * 2), bubble.h - BAR_ROOM - 4);
  // 두 종류까지 들어가는 폭이라 한 종류면 조금 남는다
  const itemWidth = size * STAMP_RADIUS * 2 + COUNT_GAP + countWidth;
  const width = itemWidth * kinds.length + gap * (kinds.length - 1);
  const left = bubble.x + (bubble.w - width) / 2;
  return kinds.map((kind, i) => ({
    ...kind,
    x: left + i * (itemWidth + gap) + size * STAMP_RADIUS,
    y: bubble.y + (bubble.h - BAR_ROOM) / 2 + 1.5,
    size,
    countWidth,
  }));
}

const middle = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];

export function putHearts(layer: Layer, r: Rect, left: number, total: number): void {
  const [w, h] = [r.w - 4, r.h - 12];
  layer.put("lives", w + EDGE, h + EDGE, (ctx) => clay(ctx, 0x471d2a, box(-w / 2, -h / 2, w, h, h / 2), { shine: 0.2 }), ...middle(r));
  const slot = (r.w - LIVES_NUMBER_WIDTH - LIVES_PAD * 2) / total;
  const size = Math.min(slot * 0.98, r.h * 0.44);
  for (let i = 0; i < total; i++) {
    const full = i < left;
    layer.put(`heart${full}`, size + EDGE, size + EDGE, (ctx) => drawHeart(ctx, size, full), r.x + LIVES_PAD + 2 + slot * (i + 0.5), r.y + r.h / 2);
  }
}

export function putCard(layer: Layer, r: Rect, color: number, radius = 14): void {
  layer.put(`card${color}-${radius}`, r.w + EDGE, r.h + EDGE, (ctx) => drawCard(ctx, r.w, r.h, color, radius), ...middle(r));
}

export function putOutline(layer: Layer, r: Rect, color: number, alpha = 1): void {
  layer.put(`outline${color}`, r.w + EDGE, r.h + EDGE, (ctx) => drawOutline(ctx, r.w, r.h, color), ...middle(r), { alpha });
}

export function putStamp(layer: Layer, x: number, y: number, size: number, filling: FillingId): void {
  layer.put(`stamp-${filling}`, size + 2, size + 2, (ctx) => drawStamp(ctx, size, filling), x, y);
}

export function putBun(layer: Layer, x: number, y: number, w: number, grade: Grade, filling: FillingId, pose?: Pose): void {
  putColoredBun(layer, x, y, w, BUN_COLOR[grade], filling, 1, pose);
}

function putColoredBun(
  layer: Layer,
  x: number,
  y: number,
  w: number,
  color: number,
  filling: FillingId,
  facing: 1 | -1,
  pose?: Pose,
): void {
  layer.put(
    `bun${color}-${filling}-${facing}`,
    w + EDGE,
    w * BUN_RATIO + EDGE,
    (ctx) => drawStampedBun(ctx, w, color, filling, facing),
    x,
    y,
    pose,
  );
}

/** 색을 이 간격으로만 바꿔 그림의 수를 줄인다. 눈으로는 이어져 보인다 */
const DONENESS_STEP = 0.05;
const stepped = (doneness: number): number =>
  Math.floor(doneness / DONENESS_STEP + 1e-6) * DONENESS_STEP + 1e-6;

const POUR_SEC = 0.18;
const FLIP_SEC = 0.24;

export const moldBunWidth = (r: Rect): number => Math.min(r.w * 0.9, r.h * 1.14);

/** 틀 전체를 받치는 쇠판과 아래에서 새는 불빛 */
export function putGriddle(layer: Layer, molds: readonly Rect[]): void {
  const [first, last] = [molds[0]!, molds.at(-1)!];
  const w = last.x + last.w - first.x + 6;
  const h = last.y + last.h - first.y + 6;
  const [x, y] = [first.x - 3 + w / 2, first.y - 3 + h / 2];
  layer.put("griddle", w + 16, h + 26, (ctx) => drawGriddle(ctx, w, h), x, y);
}

/** 진열대. 속마다 한 칸씩 나눠 쌓는다 */
export function putRack(layer: Layer, cells: readonly Rect[]): void {
  const [first, last] = [cells[0]!, cells.at(-1)!];
  const w = last.x + last.w - first.x;
  layer.put("rack", w + EDGE, first.h + EDGE, (ctx) => drawRack(ctx, w, first.h), first.x + w / 2, first.y + first.h / 2);
}

export const trayBunWidth = (r: Rect): number => Math.min(r.w - 6, (r.h - 8) * 1.02);

const PILE_MAX = 3;

/** 쌓인 붕어빵. 가장 나쁜 것이 맨 위에 보인다 */
export function putPile(layer: Layer, r: Rect, count: number, worst: Grade, filling: FillingId): void {
  const w = trayBunWidth(r);
  const shown = Math.min(count, PILE_MAX);
  const step = Math.min((r.w - w) / 2, 6);
  for (let i = 0; i < shown; i++) {
    const n = i - (shown - 1) / 2;
    putBun(layer, r.x + r.w / 2 + n * step, r.y + r.h / 2 - n * 5 + 1, w, worst, filling);
  }
  const badge = countBadge(r);
  layer.put("count", badge.w + 2, badge.h + 2, (ctx) => drawCount(ctx, badge.w), ...middle(badge));
}

/** 쌓인 개수를 적는 자리 */
export const countBadge = (r: Rect): Rect => ({ x: Math.min(r.x + r.w / 2 + trayBunWidth(r) / 2 - 9, r.x + r.w - 21), y: r.y - 1, w: 22, h: 22 });

const LABEL_ROOM = 20;

/** 속재료 그릇 단추. 이름은 hud가 쓴다. 고른 것은 밝아지고 조금 떠오른다 */
export function putFilling(layer: Layer, r: Rect, filling: FillingId, chosen: boolean): void {
  if (chosen) layer.put("chosen", r.w + EDGE, r.h + EDGE, (ctx) => {
    drawCard(ctx, r.w, r.h, COLOR.light);
    clay(ctx, COLOR.cream, box(-r.w / 2 + 4, -r.h / 2 + 4, r.w - 8, r.h - 8, 11), { lift: 0, depth: 0 });
  }, ...middle(r));
  else putCard(layer, r, COLOR.button);
  const room = r.h - LABEL_ROOM;
  const scale = Math.min((room - 2) / 52, (r.w - 12) / 66, 1.15);
  const [x, y] = [r.x + r.w / 2, r.y + room / 2 + Math.min(scale * 4, 3)];
  layer.put(`bowl-${filling}`, 66 * scale + EDGE, 56 * scale + EDGE, (ctx) => drawBowl(ctx, scale, filling), x, y);
  // 그릇 색만으로 헷갈리지 않게 무늬를 앞에 크게 붙인다
  const stamp = Math.max(26 * scale, 19);
  putStamp(layer, x, Math.min(y + 11 * scale, r.y + room - stamp / 2 + 2), stamp, filling);
}

/** 틀 한 칸과 그 안의 붕어빵. shine은 부채가 있을 때 반짝이는 정도(0~1)이고 없으면 null이다 */
export function putMold(layer: Layer, r: Rect, mold: Mold, perfectTo: number, shine: number | null): void {
  const [x, y] = middle(r);
  const w = moldBunWidth(r);
  const side = mold.phase === "cookingBack" ? -1 : 1;
  layer.put(`mold${side}`, r.w, r.h, (ctx) => drawMoldCell(ctx, r.w, r.h, w, side), x, y);
  if (mold.phase === "empty") return;
  if (mold.phase === "cookingFront" && mold.sinceTap < POUR_SEC) {
    const grow = 0.55 + 0.45 * (mold.sinceTap / POUR_SEC);
    layer.put("batter", w + EDGE, w * BUN_RATIO + EDGE, (ctx) => drawBatter(ctx, w), x, y, { scaleX: grow, scaleY: grow });
    return;
  }

  const filling = mold.filling!;
  const color = (doneness: number): number => bakeColor(stepped(doneness), perfectTo);
  if (mold.phase === "cookingFront") {
    putColoredBun(layer, x, y, w, color(mold.front), filling, 1);
  } else {
    // 뒤집으면 좌우가 바뀌고, 먼저 익힌 앞면 색은 아래 테두리로 남는다. 도는 동안에도 색은 바로 뒷면이다
    const turn = Math.min(mold.sinceTap / FLIP_SEC, 1);
    const pose = { scaleY: Math.max(Math.abs(Math.cos(Math.PI * (1 - turn))), 0.12) };
    const hop = Math.sin(Math.PI * turn) * r.h * 0.12;
    putColoredBun(layer, x, y + w * 0.055 - hop, w, color(mold.front), filling, -1, pose);
    putColoredBun(layer, x, y - hop, w, color(mold.back), filling, -1, pose);
  }
  const facing = mold.phase === "cookingFront" ? mold.front : mold.back;
  if (shine !== null && judgeSide(facing, perfectTo) === "perfect") {
    layer.put("sparkle", w * 1.1, w, (ctx) => drawSparkle(ctx, w), x, y, { alpha: 0.35 + 0.65 * shine });
  }
}

function moodOf(customer: Customer): Mood {
  if (customer.servedFor !== null) return customer.gotUnder ? "gloomy" : "happy";
  return patienceRatio(customer) < LOW_PATIENCE ? "worried" : "calm";
}

export interface CustomerPose {
  dx: number;
  dy: number;
  alpha: number;
}

/** 손님 한 명. 말풍선과 이름의 글자는 hud가 쓴다. leaving이면 떠나는 뒷모습이라 사람만 그린다 */
export function putCustomer(
  layer: Layer,
  r: Rect,
  customer: Customer,
  nameLit: boolean,
  pose: CustomerPose,
  leaving = false,
): void {
  const { bubble, face, bar, name } = seatParts(r);
  const { regular, trait } = customer;
  const pondering = isPondering(customer);
  const mood = leaving && customer.servedFor === null ? "gloomy" : moodOf(customer);
  const person = { ...lookOf(customer.id, regular, trait), mood, trait, pondering };

  const { scale } = face;
  const bottom = r.y + r.h - COUNTER_RISE - face.y;
  const top = PERSON.top * scale;
  const x = face.x + pose.dx;
  const y = face.y + pose.dy;
  layer.put(
    `person${JSON.stringify(person)}`,
    PERSON.halfWidth * 2 * scale + 4,
    bottom - top,
    (ctx) => {
      ctx.translate(0, -(top + bottom) / 2);
      // 통통 뛸 때 몸 아래가 비지 않게 조금 더 길게 그린다
      drawPerson(ctx, scale, bottom + 6, person);
    },
    x,
    y + (top + bottom) / 2,
    { alpha: pose.alpha },
  );
  if (leaving) return;

  // 성격이 있는 손님과 골목 주민 여섯은 앞에 소품을 놓는다. 물음표만 머리 옆에 뜬다
  const prop = trait ?? alleyProp(regular);
  if (prop !== null) {
    const size = 60 * scale * 1.05;
    const [dx, dy] = prop === "fickle" ? [44, -34] : [40, 72];
    // 단골의 소품은 이름표에 가리지 않게 그 위에 둔다
    const py = Math.min(y + dy * scale, regular === null ? Infinity : name.y - size * 0.24);
    const px = Math.min(x + dx * scale, r.x + r.w - size * 0.36);
    layer.put(`prop-${prop}`, size, size, (ctx) => drawProp(ctx, scale * 1.05, prop), px, py, { alpha: pose.alpha });
  }

  if (regular !== null) {
    putCard(layer, name, nameLit ? COLOR.gold : 0xdcc7a6, 8);
    layer.put("star", 18, 18, (ctx) => drawStar(ctx, 15), name.x + 11, name.y + name.h / 2, { alpha: nameLit ? 1 : 0.55 });
  }
  if (customer.servedFor !== null) return;

  const h = bubble.h + TAIL_HEIGHT * 2;
  layer.put(
    `bubble${pondering}`,
    bubble.w + EDGE,
    h + EDGE,
    (ctx) => drawBubble(ctx, bubble.w, bubble.h, TAIL_HEIGHT, pondering),
    bubble.x + bubble.w / 2,
    bubble.y + bubble.h / 2,
  );
  for (const item of bubbleItems(r, customer.remaining)) {
    putStamp(layer, item.x, item.y, item.size, item.filling);
  }
  putPatience(layer, bar, patienceRatio(customer));
}

function putPatience(layer: Layer, r: Rect, ratio: number): void {
  const { high, middle: half, low } = PATIENCE_COLOR;
  const color = ratio < LOW_PATIENCE ? low : ratio < HALF_PATIENCE ? half : high;
  const round = (tint: number) => (ctx: Ctx) => fill(ctx, css(tint), box(-r.w / 2, -r.h / 2, r.w, r.h, r.h / 2));
  layer.put("bar", r.w, r.h, round(0xe0cdb2), ...middle(r));
  if (ratio <= 0) return;
  layer.put(`bar${color}`, r.w, r.h, round(color), r.x + (r.w * ratio) / 2, r.y + r.h / 2, { scaleX: ratio });
}
