import { BALANCE, type FillingId } from "../config/balance";
import { bakeColor, BUN_COLOR, COLOR, css } from "../art/palette";
import {
  BUN_RATIO,
  drawBatter,
  drawMoldCell,
  drawSparkle,
  drawStamp,
  drawStampedBun,
} from "../art/food";
import { box, fill } from "../art/paper";
import { alleyProp, drawPerson, drawProp, lookOf, PERSON, type Mood, type PropId } from "../art/people";
import { drawBubble, drawCard, drawHeart, drawOutline } from "../art/props";
import { judgeSide, type Grade, type Mold } from "../core/baking";
import type { Order } from "../core/orders";
import { isPondering, patienceRatio, type Customer } from "../core/shift";
import type { Layer, Pose } from "./layer";
import type { Rect } from "./view";

const LOW_PATIENCE = 1 / 3;
const HALF_PATIENCE = 2 / 3;
const PATIENCE_COLOR = { high: 0x7cc08a, middle: 0xf7c53b, low: 0xe2574c } as const;

/** 그림자가 잘리지 않게 그림마다 두는 여백 */
const EDGE = 6;

/** 생명 그림 오른쪽에 숫자를 쓸 자리 */
const LIVES_NUMBER_WIDTH = 30;

export const livesNumber = (r: Rect): Rect => ({
  x: r.x + r.w - LIVES_NUMBER_WIDTH,
  y: r.y,
  w: LIVES_NUMBER_WIDTH,
  h: r.h,
});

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
  const radius = Math.min((bar.y - top) * 0.37, r.w * (isNarrow(r) ? 0.25 : 0.21));
  return { bubble, face: { x: r.x + r.w / 2, y: top + radius, r: radius }, bar, name };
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

/** 16px "×2"와 "2"가 들어가는 폭 */
const COUNT_WIDTH = 22;
const NARROW_COUNT_WIDTH = 11;
const COUNT_GAP = 2;
const ITEM_GAP = 6;
/** 하드 난이도처럼 자리가 이보다 좁으면 ×를 빼고 무늬를 크게 그린다 */
const NARROW_SEAT = 110;
/** stamp의 바깥 원과 테두리까지 잰 반지름. size에 곱한다 */
const STAMP_RADIUS = 0.62;

/** 개수 글자의 왼쪽 끝. 세로 가운데는 무늬와 같다. */
export const countLeft = (item: BubbleItem): number =>
  item.x + item.size * STAMP_RADIUS + COUNT_GAP;

export const isNarrow = (seat: Rect): boolean => seat.w < NARROW_SEAT;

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
  const size = Math.min((slot - COUNT_GAP - countWidth) / (STAMP_RADIUS * 2), bubble.h * 0.7);
  const itemWidth = size * STAMP_RADIUS * 2 + COUNT_GAP + countWidth;
  const width = itemWidth * kinds.length + gap * (kinds.length - 1);
  const left = bubble.x + (bubble.w - width) / 2;
  return kinds.map((kind, i) => ({
    ...kind,
    x: left + i * (itemWidth + gap) + size * STAMP_RADIUS,
    y: bubble.y + bubble.h / 2,
    size,
    countWidth,
  }));
}

const middle = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];

export function putHearts(layer: Layer, r: Rect, left: number, total: number): void {
  const slot = (r.w - LIVES_NUMBER_WIDTH) / total;
  const size = Math.min(slot * 0.95, r.h * 0.5);
  for (let i = 0; i < total; i++) {
    const full = i < left;
    layer.put(`heart${full}`, size + EDGE, size + EDGE, (ctx) => drawHeart(ctx, size, full), r.x + slot * (i + 0.5), r.y + r.h / 2);
  }
}

export function putCard(layer: Layer, r: Rect, color: number, radius = 12): void {
  layer.put(`card${color}-${radius}`, r.w + EDGE, r.h + EDGE, (ctx) => drawCard(ctx, r.w, r.h, color, radius), ...middle(r));
}

export function putOutline(layer: Layer, r: Rect, color: number, alpha = 1): void {
  layer.put(`outline${color}`, r.w + EDGE, r.h + EDGE, (ctx) => drawOutline(ctx, r.w, r.h, color), ...middle(r), { alpha });
}

export function putStamp(layer: Layer, x: number, y: number, size: number, filling: FillingId): void {
  const w = size * 1.3 + EDGE;
  layer.put(`stamp-${filling}`, w, w, (ctx) => drawStamp(ctx, size, filling), x, y);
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

export const moldBunWidth = (r: Rect): number => Math.min(r.w * 0.86, r.h * 1.4);

/** 틀 한 칸과 그 안의 붕어빵. shine은 부채가 있을 때 반짝이는 정도(0~1)이고 없으면 null이다 */
export function putMold(layer: Layer, r: Rect, mold: Mold, perfectTo: number, shine: number | null): void {
  const [x, y] = middle(r);
  const w = moldBunWidth(r);
  layer.put("mold", r.w + EDGE, r.h + EDGE, (ctx) => drawMoldCell(ctx, r.w, r.h, w), x, y);
  if (mold.phase === "empty") return;
  if (mold.phase === "battered") {
    const grow = 0.55 + 0.45 * Math.min(mold.sinceTap / POUR_SEC, 1);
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
    putColoredBun(layer, x, y + w * 0.065 - hop, w, color(mold.front), filling, -1, pose);
    putColoredBun(layer, x, y - hop, w, color(mold.back), filling, -1, pose);
  }
  const facing = mold.phase === "cookingFront" ? mold.front : mold.back;
  if (shine !== null && judgeSide(facing, perfectTo) === "perfect") {
    layer.put("sparkle", w, w * 0.8, (ctx) => drawSparkle(ctx, w), x, y, { alpha: 0.35 + 0.65 * shine });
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

  const bottom = r.y + r.h + 4 - face.y;
  const top = PERSON.top * face.r - EDGE / 2;
  const x = face.x + pose.dx;
  const y = face.y + pose.dy;
  layer.put(
    `person${JSON.stringify(person)}`,
    PERSON.halfWidth * 2 * face.r + EDGE,
    bottom - top,
    (ctx) => {
      ctx.translate(0, -(top + bottom) / 2);
      drawPerson(ctx, face.r, bottom, person);
    },
    x,
    y + (top + bottom) / 2,
    { alpha: pose.alpha },
  );
  if (leaving) return;

  // 단골은 얼굴 왼쪽에 별표, 성격이 있는 주민과 골목 주민 여섯은 오른쪽에 소품을 둔다
  const room = r.w / 2 - face.r;
  const offset = face.r + room / 2;
  const size = Math.min(room * 0.75, 28);
  const prop = (id: PropId, side: 1 | -1): void =>
    layer.put(`prop-${id}`, size * 1.4 + EDGE, size * 1.4 + EDGE, (ctx) => drawProp(ctx, size, id), x + side * offset, y, { alpha: pose.alpha });
  if (regular !== null) prop("star", -1);
  const right = trait ?? alleyProp(regular);
  if (right !== null) prop(right, 1);

  if (regular !== null) putCard(layer, name, nameLit ? COLOR.light : COLOR.panel, 6);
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
  const w = r.w - 2;
  const h = r.h - 2;
  layer.put("bar", r.w, r.h, (ctx) => fill(ctx, css(COLOR.ironDark), box(-r.w / 2, -r.h / 2, r.w, r.h, 3)), ...middle(r));
  if (ratio <= 0) return;
  layer.put(`bar${color}`, w, h, (ctx) => fill(ctx, css(color), box(-w / 2, -h / 2, w, h, 2)), r.x + 1 + (w * ratio) / 2, r.y + r.h / 2, { scaleX: ratio });
}
