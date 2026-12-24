import type { TraitId, Visitor } from "../core/orders";
import type { Avatar } from "../core/pack";
import { ALLEY_AVATAR, avatarShapes, type Shape } from "./avatarShapes";
import { COLOR, css } from "./palette";
import { box, circle, ellipse, fill, paper, poly, stroke, type Ctx } from "./paper";

export type Mood = "calm" | "worried" | "happy" | "gloomy";

/** 손님 한 명의 겉모습. 얼굴 반지름이 1인 좌표로 그린다 */
export interface Person {
  readonly clothes: number;
  /** 없으면 눈썹이 잘 보이게 앞머리를 짧게 친 얼굴이다 */
  readonly avatar: Avatar | null;
  readonly birthday: boolean;
  readonly mood: Mood;
  readonly trait: TraitId | null;
  readonly pondering: boolean;
}

const SKIN = 0xf3cfa4;
const INK = css(COLOR.ironDark);

/** 일반 손님의 차림. 단골의 주황 목도리와 헷갈리지 않게 주황은 뺀다 */
const STRANGERS: readonly { clothes: number; avatar: Avatar }[] = [
  { clothes: 0x5b7db1, avatar: { hair: 1, glasses: 0, hat: 0, scarf: 0 } },
  { clothes: 0x6f9e7d, avatar: { hair: 2, glasses: 0, hat: 0, scarf: 0 } },
  { clothes: 0xb56576, avatar: { hair: 3, glasses: 1, hat: 0, scarf: 0 } },
  { clothes: 0x8a6fa8, avatar: { hair: 0, glasses: 0, hat: 1, scarf: 0 } },
  { clothes: 0x4f9aa3, avatar: { hair: 4, glasses: 0, hat: 0, scarf: 0 } },
  { clothes: 0xb56576, avatar: { hair: 5, glasses: 2, hat: 0, scarf: 0 } },
  { clothes: 0x5b7db1, avatar: { hair: 1, glasses: 0, hat: 2, scarf: 0 } },
];

type AlleyProp = "tofu" | "umbrella" | "bread" | "moon" | "cat" | "lighthouse";

/** 골목 주민 여섯 명의 차림과 소품. 키는 ALLEY_REGULARS의 이름이다 */
const ALLEY: Readonly<Record<string, { clothes: number; avatar: Avatar; prop: AlleyProp }>> = {
  "두부집 달래": { clothes: 0xd9cdb8, avatar: { hair: 2, glasses: 0, hat: 0, scarf: 2 }, prop: "tofu" },
  "우산 장수 보슬": { clothes: 0x4f7fa8, avatar: { hair: 4, glasses: 0, hat: 0, scarf: 1 }, prop: "umbrella" },
  "빵모자 할아버지": { clothes: 0x7a6248, avatar: { hair: 5, glasses: 1, hat: 3, scarf: 0 }, prop: "bread" },
  "야간반 또각": { clothes: 0x3f4d7a, avatar: { hair: 3, glasses: 2, hat: 0, scarf: 3 }, prop: "moon" },
  "고양이 집사 나비": { clothes: 0xc27a8a, avatar: { hair: 1, glasses: 0, hat: 1, scarf: 1 }, prop: "cat" },
  "등대지기 깜빡": { clothes: 0x3f8a86, avatar: { hair: 0, glasses: 0, hat: 2, scarf: 3 }, prop: "lighthouse" },
};

export const REGULAR_CLOTHES = 0x8f5a38;

/** 순번과 단골 정보로 옷과 얼굴을 고른다. 성격은 눈썹과 표정으로 보이므로 얼굴을 가리지 않는다 */
export function lookOf(
  id: number,
  regular: Visitor | null,
  trait: TraitId | null,
): Pick<Person, "clothes" | "avatar" | "birthday"> {
  if (regular === null) {
    const stranger = STRANGERS[id % STRANGERS.length]!;
    return { clothes: stranger.clothes, avatar: trait === null ? stranger.avatar : null, birthday: false };
  }
  const birthday = regular.birthday === true;
  const alley = regular.id === undefined ? ALLEY[regular.name] : undefined;
  if (alley) return { clothes: alley.clothes, avatar: alley.avatar, birthday };
  return { clothes: REGULAR_CLOTHES, avatar: regular.avatar ?? ALLEY_AVATAR, birthday };
}

export const alleyProp = (regular: Visitor | null): AlleyProp | null =>
  regular !== null && regular.id === undefined ? (ALLEY[regular.name]?.prop ?? null) : null;

/** 사람 그림이 차지하는 범위(얼굴 반지름 단위). 아래 끝은 자리마다 다르다 */
export const PERSON = { halfWidth: 1.55, top: -1.6 } as const;

/** 얼굴 가운데가 (0, 0), 반지름이 r이고 몸은 bottom까지 내려온다 */
export function drawPerson(ctx: Ctx, r: number, bottom: number, person: Person): void {
  const px = 1 / r;
  const end = bottom / r;
  const look = person.avatar && avatarShapes(person.avatar, person.birthday);
  ctx.save();
  ctx.scale(r, r);
  look?.back.forEach((shape) => drawShape(ctx, shape, px));
  paper(ctx, person.clothes, box(-1.12, 0.78, 2.24, Math.max(end - 0.78, 0.5), [0.55, 0.55, 0, 0]), px);
  stroke(ctx, "rgb(0 0 0 / 22%)", 0.06, (c) => {
    c.moveTo(0, 1.25);
    c.lineTo(0, end);
  });
  paper(ctx, SKIN, circle(0, 0, 1), px);
  drawFace(ctx, person);
  look?.front.forEach((shape) => drawShape(ctx, shape, px));
  if (person.avatar === null) {
    paper(ctx, 0x4a3426, (c) => {
      c.arc(0, 0, 1.05, Math.PI * 1.2, Math.PI * 1.8);
      c.quadraticCurveTo(0, -0.86, -0.85, -0.62);
    }, px, { lift: 0.7, edge: 0.5 });
  }
  ctx.restore();
}

function drawShape(ctx: Ctx, shape: Shape, px: number): void {
  const path =
    shape.kind === "circle"
      ? circle(shape.x, shape.y, shape.r)
      : shape.kind === "rect"
        ? box(shape.x, shape.y, shape.w, shape.h, shape.radius)
        : poly(...shape.points);
  if (shape.line === undefined) paper(ctx, shape.color, path, px, { lift: 0.7, edge: 0.5 });
  else stroke(ctx, css(shape.color), shape.line, path);
}

function drawFace(ctx: Ctx, { mood, trait, pondering }: Person): void {
  for (const side of [-1, 1]) {
    fill(ctx, "rgb(226 110 90 / 35%)", ellipse(side * 0.62, 0.26, 0.17, 0.11));
    const x = side * 0.38;
    if (mood === "happy") {
      stroke(ctx, INK, 0.1, (c) => c.arc(x, -0.04, 0.17, Math.PI, Math.PI * 2));
    } else if (mood === "gloomy") {
      stroke(ctx, INK, 0.1, (c) => {
        c.moveTo(x - side * 0.17, -0.18);
        c.lineTo(x + side * 0.17, -0.02);
      });
    } else {
      fill(ctx, "#ffffff", circle(x, -0.12, 0.23));
      fill(ctx, INK, circle(x, pondering ? -0.24 : -0.12, 0.12));
    }
  }
  if (mood === "calm" || mood === "worried") drawBrows(ctx, trait, mood);
  drawMouth(ctx, mood, trait === "chatty");
  if (mood === "worried") {
    // 땀방울
    fill(ctx, "#7fc4e8", (c) => {
      c.moveTo(0.8, -0.62);
      c.bezierCurveTo(1.02, -0.3, 0.92, -0.18, 0.8, -0.18);
      c.bezierCurveTo(0.68, -0.18, 0.58, -0.3, 0.8, -0.62);
    });
  }
}

function drawBrows(ctx: Ctx, trait: TraitId | null, mood: Mood): void {
  if (trait === "hasty") {
    for (const side of [-1, 1]) {
      stroke(ctx, INK, 0.13, (c) => {
        c.moveTo(side * 0.12, -0.38);
        c.lineTo(side * 0.62, -0.64);
      });
    }
  } else if (trait === "fickle") {
    stroke(ctx, INK, 0.12, (c) => {
      c.moveTo(-0.6, -0.42);
      c.lineTo(-0.16, -0.42);
    });
    stroke(ctx, INK, 0.12, (c) => c.arc(0.4, -0.42, 0.26, Math.PI * 1.1, Math.PI * 1.9));
  } else if (mood === "worried") {
    for (const side of [-1, 1]) {
      stroke(ctx, INK, 0.1, (c) => {
        c.moveTo(side * 0.18, -0.54);
        c.lineTo(side * 0.56, -0.4);
      });
    }
  }
}

function drawMouth(ctx: Ctx, mood: Mood, chatty: boolean): void {
  if (mood === "happy") {
    fill(ctx, INK, (c) => c.arc(0, 0.32, 0.36, 0, Math.PI));
    fill(ctx, "#e2574c", ellipse(0, 0.56, 0.17, 0.08));
  } else if (mood === "gloomy") {
    stroke(ctx, INK, 0.1, (c) => c.arc(0, 0.64, 0.24, Math.PI * 1.15, Math.PI * 1.85));
  } else if (chatty) {
    // 수다쟁이는 기다리는 동안에도 입을 크게 벌린다. 지치면 벌린 입이 처진다
    if (mood === "worried") fill(ctx, INK, (c) => c.arc(0, 0.64, 0.3, Math.PI, Math.PI * 2));
    else fill(ctx, INK, ellipse(0, 0.45, 0.23, 0.27));
  } else if (mood === "worried") {
    stroke(ctx, INK, 0.1, (c) => c.arc(0, 0.72, 0.34, Math.PI * 1.15, Math.PI * 1.85));
  } else {
    stroke(ctx, INK, 0.09, (c) => c.arc(0, 0.24, 0.26, Math.PI * 0.2, Math.PI * 0.8));
  }
}

export type PropId = "star" | TraitId | AlleyProp;

/** 손님 옆에 떠 있는 작은 소품. 가운데가 (0, 0)이고 폭이 s쯤이다 */
export function drawProp(ctx: Ctx, s: number, prop: PropId): void {
  const px = 1 / s;
  const p = (color: number, path: Parameters<typeof paper>[2]): void => paper(ctx, color, path, px, { lift: 1, edge: 0.5 });
  ctx.save();
  ctx.scale(s, s);
  switch (prop) {
    case "star":
      p(0xf7c53b, poly(...starPoints(0.55)));
      break;
    case "hasty": // 손목시계
      p(COLOR.brown, box(-0.18, -0.6, 0.36, 1.2, 0.08));
      p(COLOR.cream, circle(0, 0, 0.4));
      stroke(ctx, INK, 0.08, circle(0, 0, 0.36));
      stroke(ctx, INK, 0.08, (c) => {
        c.moveTo(0, -0.22);
        c.lineTo(0, 0);
        c.lineTo(0.16, 0.08);
      });
      break;
    case "fickle": // 물음표
      ctx.rotate(0.25);
      for (const [color, width] of [[INK, 0.34], [css(COLOR.cream), 0.19]] as const) {
        stroke(ctx, color, width, (c) => {
          c.arc(0, -0.26, 0.26, Math.PI, Math.PI * 2.4);
          c.quadraticCurveTo(0, 0.05, 0, 0.18);
        });
        stroke(ctx, color, width, (c) => {
          c.moveTo(0, 0.5);
          c.lineTo(0, 0.501);
        });
      }
      break;
    case "chatty": // 찻잔
      stroke(ctx, css(COLOR.cream), 0.1, circle(0.34, 0, 0.17));
      p(COLOR.cream, box(-0.45, -0.28, 0.75, 0.56, [0.04, 0.04, 0.25, 0.25]));
      fill(ctx, css(COLOR.brown), box(-0.38, -0.22, 0.61, 0.12, 0.04));
      p(COLOR.cream, box(-0.55, 0.36, 0.95, 0.12, 0.06));
      break;
    case "tofu":
      p(COLOR.cream, box(-0.42, -0.2, 0.84, 0.58, 0.08));
      stroke(ctx, "rgb(120 90 60 / 45%)", 0.05, (c) => {
        c.moveTo(0, -0.18);
        c.lineTo(0, 0.36);
        c.moveTo(-0.4, 0.09);
        c.lineTo(0.4, 0.09);
      });
      break;
    case "umbrella":
      stroke(ctx, css(COLOR.cream), 0.08, (c) => {
        c.moveTo(0, -0.2);
        c.lineTo(0, 0.42);
        c.arc(-0.12, 0.42, 0.12, 0, Math.PI);
      });
      p(0x7fc4e8, (c) => {
        c.arc(0, 0, 0.52, Math.PI, Math.PI * 2);
        c.quadraticCurveTo(0.35, -0.14, 0.17, 0);
        c.quadraticCurveTo(0, -0.14, -0.17, 0);
        c.quadraticCurveTo(-0.35, -0.14, -0.52, 0);
      });
      break;
    case "bread":
      p(0xd9a05b, box(-0.5, -0.24, 1, 0.5, 0.25));
      stroke(ctx, "rgb(110 60 20 / 60%)", 0.07, (c) => {
        for (const x of [-0.24, 0, 0.24]) {
          c.moveTo(x - 0.06, -0.12);
          c.lineTo(x + 0.06, 0.1);
        }
      });
      break;
    case "moon":
      p(0xf7e08a, (c) => {
        c.arc(0, 0, 0.45, Math.PI * 0.35, Math.PI * 1.65);
        c.quadraticCurveTo(-0.12, 0, 0.2, 0.4);
      });
      break;
    case "cat":
      p(COLOR.cream, (c) => {
        c.moveTo(-0.42, -0.46);
        c.lineTo(-0.14, -0.28);
        c.lineTo(0.14, -0.28);
        c.lineTo(0.42, -0.46);
        c.bezierCurveTo(0.56, 0.5, -0.56, 0.5, -0.42, -0.46);
      });
      fill(ctx, INK, circle(-0.17, -0.02, 0.06));
      fill(ctx, INK, circle(0.17, -0.02, 0.06));
      fill(ctx, "#e2574c", circle(0, 0.1, 0.05));
      break;
    case "lighthouse":
      p(COLOR.cream, poly([-0.18, -0.2], [0.18, -0.2], [0.28, 0.5], [-0.28, 0.5]));
      fill(ctx, "#c9483f", poly([-0.22, 0.02], [0.22, 0.02], [0.25, 0.22], [-0.25, 0.22]));
      p(COLOR.light, box(-0.16, -0.42, 0.32, 0.22, 0.04));
      p(0xc9483f, poly([-0.24, -0.4], [0.24, -0.4], [0, -0.6]));
      break;
  }
  ctx.restore();
}

const starPoints = (radius: number): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const length = i % 2 === 0 ? radius : radius * 0.48;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    return [Math.cos(angle) * length, Math.sin(angle) * length];
  });

export type MorakMood = "calm" | "joy" | "surprise" | "gloomy";

/** 모락이가 차지하는 범위(r 단위) */
export const MORAK = { top: -1.55, bottom: 1.1, halfWidth: 1.25 } as const;

/** 물방울 모양의 크림색 김 요정. 몸통 가운데가 (0, 0)이고 반지름이 r이다 */
export function drawMorak(ctx: Ctx, r: number, mood: MorakMood): void {
  const px = 1 / r;
  ctx.save();
  ctx.scale(r, r);
  const arm = mood === "joy" ? -0.45 : mood === "surprise" ? -0.1 : 0.42;
  for (const side of [-1, 1]) {
    paper(ctx, COLOR.cream, ellipse(side * 0.98, arm + 0.12, 0.2, 0.16), px, { lift: 0.8 });
  }
  paper(ctx, COLOR.cream, (c) => {
    c.moveTo(0.18, -1.5);
    c.bezierCurveTo(0.2, -1.05, 1, -0.75, 1, 0.08);
    c.bezierCurveTo(1, 0.72, 0.56, 1.02, 0, 1.02);
    c.bezierCurveTo(-0.56, 1.02, -1, 0.72, -1, 0.08);
    c.bezierCurveTo(-1, -0.66, -0.12, -0.8, 0.18, -1.5);
  }, px);
  paper(ctx, COLOR.light, box(-0.93, 0.42, 1.86, 0.3, 0.14), px, { lift: 0.8 });
  paper(ctx, COLOR.light, box(0.3, 0.58, 0.3, 0.44, 0.06), px, { lift: 0.8 });

  for (const side of [-1, 1]) {
    fill(ctx, "rgb(242 140 56 / 45%)", ellipse(side * 0.6, 0.14, 0.15, 0.1));
    const x = side * 0.34;
    if (mood === "joy") stroke(ctx, INK, 0.11, (c) => c.arc(x, -0.04, 0.15, Math.PI, Math.PI * 2));
    else if (mood === "gloomy") {
      stroke(ctx, INK, 0.11, (c) => {
        c.moveTo(x - side * 0.14, -0.16);
        c.lineTo(x + side * 0.14, -0.02);
      });
    } else fill(ctx, INK, circle(x, -0.09, mood === "surprise" ? 0.15 : 0.11));
  }
  if (mood === "joy") fill(ctx, INK, (c) => c.arc(0, 0.1, 0.2, 0, Math.PI));
  else if (mood === "surprise") fill(ctx, INK, ellipse(0, 0.2, 0.1, 0.13));
  else if (mood === "gloomy") stroke(ctx, INK, 0.08, (c) => c.arc(0, 0.32, 0.15, Math.PI * 1.15, Math.PI * 1.85));
  else stroke(ctx, INK, 0.08, (c) => c.arc(0, 0.08, 0.15, Math.PI * 0.15, Math.PI * 0.85));
  ctx.restore();
}
