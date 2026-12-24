import type { TraitId, Visitor } from "../core/orders";
import type { Avatar } from "../core/pack";
import { at, box, clay, ellipse, fill, line, poly, star, type ClayOptions, type Ctx, type Path } from "./clay";
import { COLOR, css, mix } from "./palette";

export type Mood = "calm" | "worried" | "happy" | "gloomy";
type Outfit = "cardigan" | "puffer" | "coat" | "hoodie";

/** 손님 한 명의 겉모습. 얼굴 폭이 82인 좌표로 그린다 */
export interface Person {
  readonly clothes: number;
  readonly outfit: Outfit;
  readonly avatar: Avatar;
  /** 곰돌이 귀가 달린 털모자처럼 골목 사람마다 다른 꾸밈 */
  readonly extra: "bear" | "pin" | "muffs" | null;
  readonly birthday: boolean;
  readonly mood: Mood;
  readonly trait: TraitId | null;
  readonly pondering: boolean;
}

type Look = Pick<Person, "clothes" | "outfit" | "avatar" | "extra">;

const SKIN = 0xffd7ae;
const SKIN_SHADE = 0xe9a07a;
const LINE = css(COLOR.line);

const look = (clothes: number, outfit: Outfit, hair: number, glasses: number, hat: number, scarf: number, extra: Person["extra"] = null): Look => ({
  clothes,
  outfit,
  avatar: { hair, glasses, hat, scarf },
  extra,
});

/** 일반 손님의 차림. 단골의 별 이름표가 없으니 옷과 머리로 서로 다르게 보인다 */
const STRANGERS: readonly Look[] = [
  look(0x9b6fc0, "cardigan", 5, 1, 0, 0),
  look(0xff7049, "puffer", 1, 0, 1, 2, "bear"),
  look(0x4b78c9, "coat", 3, 0, 0, 0, "pin"),
  look(0x5f9c74, "hoodie", 1, 0, 0, 0),
  look(0xd9657f, "coat", 2, 0, 0, 0, "muffs"),
  look(0x3f8f9c, "puffer", 4, 2, 0, 0),
  look(0xd79a3c, "hoodie", 1, 0, 2, 0),
  look(0x6c7bc4, "cardigan", 4, 0, 0, 2),
];
/** 성격은 눈썹으로 보이므로 모자가 이마를 가리지 않는 사람만 맡는다 */
const BAREHEADED = STRANGERS.filter(({ avatar }) => avatar.hat === 0);

type AlleyProp = "tofu" | "umbrella" | "bread" | "moon" | "cat" | "lighthouse";

/** 골목 주민 여섯 명의 차림과 소품. 키는 ALLEY_REGULARS의 이름이다 */
const ALLEY: Readonly<Record<string, Look & { prop: AlleyProp }>> = {
  "두부집 달래": { ...look(0xe8dcc6, "cardigan", 2, 0, 0, 2), prop: "tofu" },
  "우산 장수 보슬": { ...look(0x4f8fc0, "coat", 4, 0, 0, 1), prop: "umbrella" },
  "빵모자 할아버지": { ...look(0x8a6a48, "cardigan", 5, 1, 3, 0), prop: "bread" },
  "야간반 또각": { ...look(0x4a57a0, "coat", 3, 2, 0, 3), prop: "moon" },
  "고양이 집사 나비": { ...look(0xe08a9c, "hoodie", 1, 0, 1, 1), prop: "cat" },
  "등대지기 깜빡": { ...look(0x3a9a90, "puffer", 1, 0, 2, 3), prop: "lighthouse" },
};

const PLAIN_REGULAR = look(0xa8653f, "coat", 0, 0, 0, 1);

/** 수첩의 단골이 입는 옷 */
export const regularLook = (avatar: Avatar): Look => ({ ...PLAIN_REGULAR, avatar });

/** 순번과 단골 정보로 옷과 얼굴을 고른다 */
export function lookOf(id: number, regular: Visitor | null, trait: TraitId | null): Look & Pick<Person, "birthday"> {
  if (regular === null) {
    const crowd = trait === null ? STRANGERS : BAREHEADED;
    return { ...crowd[id % crowd.length]!, birthday: false };
  }
  const birthday = regular.birthday === true;
  const alley = regular.id === undefined ? ALLEY[regular.name] : undefined;
  if (alley) {
    const { clothes, outfit, avatar, extra } = alley;
    return { clothes, outfit, avatar, extra, birthday };
  }
  return { ...(regular.avatar ? regularLook(regular.avatar) : PLAIN_REGULAR), birthday };
}

export const alleyProp = (regular: Visitor | null): AlleyProp | null =>
  regular !== null && regular.id === undefined ? (ALLEY[regular.name]?.prop ?? null) : null;

/** 사람 그림이 차지하는 범위(얼굴 폭 82 기준). 아래 끝은 자리마다 다르다 */
export const PERSON = { halfWidth: 60, top: -74, chin: 38, hands: 88 } as const;

const DARK_HAIR = 0x4d3a59;
const BROWN_HAIR = 0x6b4630;
const WHITE_HAIR = 0xdcd4e4;
/** 어두운 머리가 밤 배경에 묻히지 않게 가장자리 빛을 세게 준다 */
const HAIR: ClayOptions = { shine: 0.75, lift: 2 };

/** 얼굴 가운데가 (0, 0)이고 몸은 bottom까지 내려온다. scale 1에서 얼굴 폭이 82다 */
export function drawPerson(ctx: Ctx, scale: number, bottom: number, person: Person, boots = false): void {
  const { avatar, birthday, extra, mood, trait } = person;
  const end = bottom / scale;
  const covered = !birthday && avatar.hat !== 0;
  at(ctx, 0, 0, () => {
    if (boots) {
      for (const side of [-1, 1]) clay(ctx, 0x4a3040, box(side * 22 - 15, end - 6, 30, 20, 9));
    }
    under(ctx, covered, -26, () => backHair(ctx, avatar.hair));
    body(ctx, person, end);
    clay(ctx, SKIN, "M-41,2C-41,-26 -24,-38 0,-38C24,-38 41,-26 41,2C41,25 25,36 0,36C-25,36 -41,25 -41,2Z", { shade: SKIN_SHADE });
    for (const side of [-1, 1]) clay(ctx, SKIN, ellipse(side * 41, 9, 6, 8), { shade: SKIN_SHADE, depth: 3, lift: 1 });
    scarf(ctx, avatar.scarf);
    face(ctx, person);
    under(ctx, covered, -14, () => frontHair(ctx, avatar.hair, covered));
    glasses(ctx, avatar.glasses);
    if (birthday) partyHat(ctx);
    else hat(ctx, avatar.hat, extra === "bear");
    if (extra === "pin") at(ctx, -26, -19, () => clay(ctx, 0xff9db4, box(-8, -3, 16, 6.5, 3), { lift: 0.8, depth: 1.5 }), 1, -0.4);
    if (extra === "muffs") {
      line(ctx, css(0xfff0dc), 5, "M-42,-2C-44,-54 44,-54 42,-2");
      for (const side of [-1, 1]) clay(ctx, 0xfff0dc, ellipse(side * 42, 6, 10, 13));
    }
    brows(ctx, trait, mood);
    if (mood === "worried") clay(ctx, 0x8fd8ff, "M36,-24q10,14 0,18q-10,-4 0,-18Z", { lift: 0.8, depth: 2, shine: 0.8 });
    const glove = avatar.scarf === 2 ? 0x36a38f : SKIN;
    if (end > PERSON.hands - 14) {
      const y = Math.min(end - 4, PERSON.hands);
      for (const side of [-1, 1]) clay(ctx, glove, ellipse(side * 26, y, 10.5, 9), { depth: 3 });
    }
  }, scale);
}

/** 모자를 쓰면 top 위의 머리카락은 모자 속에 있어 보이지 않는다 */
function under(ctx: Ctx, covered: boolean, top: number, draw: () => void): void {
  ctx.save();
  if (covered) ctx.clip(new Path2D(box(-80, top, 160, 200)));
  draw();
  ctx.restore();
}

function body(ctx: Ctx, { clothes, outfit }: Person, end: number): void {
  const wide = outfit === "puffer" ? 56 : 51;
  const bottom = Math.max(end, 46);
  const seam = css(mix(clothes, 0x20103f, 0.42));
  clay(ctx, clothes, `M${-wide},${bottom}C${-wide - 3},58 -37,37 0,37C37,37 ${wide + 3},58 ${wide},${bottom}Z`, {
    inside: () => {
      if (outfit === "puffer") {
        for (let y = 62; y < bottom + 10; y += 20) line(ctx, seam, 2.4, `M-62,${y}Q0,${y + 9} 62,${y}`);
        line(ctx, css(0xffe3a8), 3, `M0,40V${bottom}`);
        return;
      }
      line(ctx, seam, 2.4, `M0,44V${bottom}`);
      if (outfit === "cardigan") {
        for (let y = 60; y < bottom; y += 17) fill(ctx, css(0xffe3a8), ellipse(7, y, 3));
        for (const [x, y] of [[-34, 70], [-25, 92], [33, 66], [39, 89]] as const) {
          fill(ctx, "rgb(255 255 255 / 55%)", ellipse(x, y, 3.6));
          fill(ctx, css(0xffc94a), ellipse(x, y, 1.4));
        }
      } else if (outfit === "coat") {
        for (let y = 72; y < bottom; y += 18) {
          for (const x of [-9, 9]) fill(ctx, "rgb(255 241 214 / 85%)", ellipse(x, y, 2.8));
        }
      } else {
        line(ctx, css(COLOR.cream), 2.6, "M-9,54v16M9,54v16");
      }
    },
  });
  const collar = mix(clothes, 0xffffff, 0.24);
  if (outfit === "coat" || outfit === "hoodie") {
    clay(ctx, collar, "M-33,42Q0,70 33,42Q35,33 25,31H-25Q-35,33 -33,42Z", { lift: 1.4 });
  } else {
    clay(ctx, 0xfff0dc, "M-24,40Q0,58 24,40L19,32H-19Z", { lift: 1.2, depth: 3 });
  }
}

const BANGS: Path =
  "M-43,7C-51,-52 51,-52 43,7C40,-4 36,-13 32,-19Q25,-12 14,-11L16,-20Q4,-11 -13,-10L-9,-20Q-23,-13 -34,-6Q-39,-1 -43,7Z";
const SHORT: Path = "M-44,3C-52,-50 -14,-54 4,-49C30,-54 52,-38 44,3C41,-8 38,-14 32,-19C18,-13 2,-14 -8,-22C-14,-14 -26,-10 -36,-10C-40,-7 -42,-2 -44,3Z";

function backHair(ctx: Ctx, hair: number): void {
  if (hair === 2) clay(ctx, mix(BROWN_HAIR, 0, 0.12), "M-44,-6C-46,-42 46,-42 44,-6C53,10 53,28 44,36C24,44 -24,44 -44,36C-53,28 -53,10 -46,-6Z", HAIR);
  if (hair === 3) clay(ctx, mix(DARK_HAIR, 0, 0.12), "M-43,-8C-45,-42 45,-42 43,-8C54,26 52,50 42,58H-42C-52,50 -54,26 -45,-8Z", HAIR);
  if (hair === 5) clay(ctx, WHITE_HAIR, "M-38,-26C-56,-22 -57,6 -47,20C-40,31 40,31 47,20C57,6 56,-22 38,-26Z", { lift: 2 });
  if (hair === 4) clay(ctx, BROWN_HAIR, "M-38,-26C-57,-22 -58,4 -48,18C-40,28 40,28 48,18C58,4 57,-22 38,-26Z", HAIR);
}

function frontHair(ctx: Ctx, hair: number, covered: boolean): void {
  if (hair === 1) clay(ctx, BROWN_HAIR, SHORT, HAIR);
  if (hair === 2 || hair === 3) {
    const color = hair === 2 ? BROWN_HAIR : DARK_HAIR;
    clay(ctx, color, BANGS, {
      ...HAIR,
      inside: () => line(ctx, "rgb(255 230 210 / 30%)", 4, "M-27,-30Q-6,-42 21,-32"),
    });
  }
  if ((hair === 4 || hair === 5) && !covered) {
    const color = hair === 4 ? BROWN_HAIR : WHITE_HAIR;
    for (const [x, y, r] of [[-37, -18, 13], [-25, -32, 15], [35, -20, 13], [18, -36, 15], [-4, -39, 16]] as const) {
      clay(ctx, color, ellipse(x, y, r), { ...HAIR, shine: hair === 4 ? 0.6 : 0.36, lift: 1.6 });
    }
  }
}

function glasses(ctx: Ctx, kind: number): void {
  if (kind === 0) return;
  const color = css(kind === 1 ? 0xc4793a : 0x3a2a4a);
  for (const x of [-17, 17]) {
    const lens = kind === 1 ? ellipse(x, 7, 11.5) : box(x - 12, -3, 24, 19, 5);
    fill(ctx, "rgb(255 255 255 / 20%)", lens);
    line(ctx, color, 2.7, lens);
  }
  line(ctx, color, 2.7, "M-5,6q5,-4 10,0");
}

function hat(ctx: Ctx, kind: number, bear: boolean): void {
  if (kind === 1) {
    const color = bear ? 0xffd04d : 0xc9506f;
    if (bear) {
      for (const side of [-1, 1]) {
        clay(ctx, color, ellipse(side * 32, -41, 11.5));
        fill(ctx, css(0xff9d6b), ellipse(side * 32, -40, 5.5));
      }
    }
    clay(ctx, color, "M-43,-9C-47,-60 47,-60 43,-9Q0,-23 -43,-9Z", {
      inside: () => {
        if (!bear) line(ctx, "rgb(255 241 214 / 70%)", 4, "M-44,-30Q0,-48 44,-30");
      },
    });
    clay(ctx, 0xfff0cf, "M-45,-6Q0,-24 45,-6Q49,-17 42,-21Q0,-37 -42,-21Q-49,-17 -45,-6Z", {
      depth: 3,
      inside: () => line(ctx, css(0xe2c08a), 2, "M-30,-36v26M-18,-36v24M-6,-36v22M6,-36v22M18,-36v24M30,-36v26"),
    });
    if (!bear) clay(ctx, 0xfff0cf, ellipse(0, -54, 10.5));
  } else if (kind === 2) {
    clay(ctx, 0x4f86dd, "M-44,-8C-46,-58 46,-58 44,-8Q0,-24 -44,-8Z", {
      inside: () => line(ctx, "rgb(20 20 70 / 30%)", 2.2, "M0,-50V-10M-20,-48Q-28,-30 -26,-8M20,-48Q28,-30 26,-8"),
    });
    clay(ctx, 0x2f56a4, "M-28,-14Q8,-30 52,-14Q62,-8 56,-3Q14,-14 -26,-5Q-34,-9 -28,-14Z", { depth: 3 });
    clay(ctx, COLOR.gold, ellipse(0, -47, 4.5), { lift: 0.6, depth: 1.5 });
  } else if (kind === 3) {
    clay(ctx, 0x8a5fa8, "M-46,-22C-58,-50 -12,-64 16,-56C46,-52 58,-30 46,-20C20,-12 -26,-10 -46,-22Z");
    line(ctx, css(0x6a4488), 5, "M4,-57l5,-9");
  }
}

function partyHat(ctx: Ctx): void {
  at(ctx, 6, -34, () => {
    clay(ctx, COLOR.gold, "M-24,4L-1,-38Q0,-40 1,-38L24,4Q0,12 -24,4Z", {
      inside: () => {
        line(ctx, css(0xff6f61), 6, "M-26,-2L14,-22M-10,12L26,-6");
      },
    });
    clay(ctx, 0xfff0dc, ellipse(0, -39, 6.5), { depth: 3 });
  }, 1, 0.16);
}

const SCARF: Path = "M-37,30Q0,48 37,30Q43,41 33,47Q0,59 -33,47Q-43,41 -37,30Z";

function scarf(ctx: Ctx, kind: number): void {
  if (kind === 0) return;
  const color = kind === 1 ? 0xff8a3c : kind === 2 ? 0x36a38f : 0xd9503f;
  const stripes = kind === 1 ? null : css(0xfff2e0);
  clay(ctx, color, box(12, 44, 17, 36, 5), {
    lift: 1.4,
    inside: () => {
      if (stripes !== null) line(ctx, stripes, 4, "M8,60H34M8,71H34");
    },
  });
  clay(ctx, color, SCARF, {
    inside: () => {
      if (stripes !== null) line(ctx, stripes, 4.4, "M-23,34l-4,20M-8,37l-3,22M8,37l3,22M23,34l4,20");
    },
  });
}

function face(ctx: Ctx, { mood, trait, pondering }: Person): void {
  for (const side of [-1, 1]) {
    fill(ctx, "rgb(255 120 100 / 50%)", ellipse(side * 28, 17, 7.5, 4.8));
    const x = side * 17;
    if (mood === "happy") {
      line(ctx, LINE, 3.4, `M${x - 6.5},8q6.5,-8.500 13,0`);
    } else if (mood === "gloomy") {
      line(ctx, LINE, 3.4, `M${x - side * 6},3L${x + side * 6},8`);
    } else {
      const up = pondering ? -4 : 0;
      fill(ctx, LINE, ellipse(x, 7 + up, 4.4, 5.9));
      fill(ctx, "#fff", ellipse(x - 1.4, 4.5 + up, 1.8));
      fill(ctx, "rgb(255 255 255 / 80%)", ellipse(x + 1.4, 9.4 + up, 0.9));
    }
  }
  fill(ctx, css(0xe09a76), ellipse(0, 13, 2.4, 1.6));
  mouth(ctx, mood, trait === "chatty");
}

function mouth(ctx: Ctx, mood: Mood, chatty: boolean): void {
  const wide = "M-9.5,18Q0,21 9.5,18Q8.5,31 0,31Q-8.5,31 -9.5,18Z";
  if (mood === "happy" || (chatty && mood === "calm")) {
    fill(ctx, css(0x8c2f35), wide);
    fill(ctx, css(0xff8f88), ellipse(0, 28, 5, 2.6));
  } else if (chatty && mood === "worried") {
    fill(ctx, css(0x8c2f35), "M-8,29Q-7,19 0,19Q7,19 8,29Q0,26 -8,29Z");
  } else if (mood === "calm") {
    line(ctx, LINE, 2.8, "M-6,20q6,5.5 12,0");
  } else {
    line(ctx, LINE, 2.8, "M-6,26q6,-6.5 12,0");
  }
}

/** 눈썹은 앞머리보다 앞에 그려 늘 보이게 한다 */
function brows(ctx: Ctx, trait: TraitId | null, mood: Mood): void {
  if (mood === "happy" || mood === "gloomy") return;
  if (trait === "hasty") line(ctx, LINE, 4.4, "M-27,-11L-9,-3M27,-11L9,-3");
  else if (trait === "fickle") line(ctx, LINE, 3.6, "M-26,-4H-10M9,-9Q18,-18 27,-9");
  else if (mood === "worried") line(ctx, LINE, 3, "M-25,-3l12,-5M25,-3l-12,-5");
}

export type PropId = TraitId | AlleyProp;

/** 손님 앞 조리대에 놓이는 작은 소품. 가운데가 (0, 0)이고 폭이 40쯤이다 */
export function drawProp(ctx: Ctx, scale: number, prop: PropId): void {
  at(ctx, 0, 0, () => PROP[prop](ctx), scale);
}

const PROP: Record<PropId, (ctx: Ctx) => void> = {
  hasty: (ctx) => {
    // 탁상시계
    for (const side of [-1, 1]) {
      line(ctx, css(0x8f3a30), 4.5, `M${side * 8},13l${side * 4},6`);
      clay(ctx, COLOR.gold, ellipse(side * 10, -13, 6.5), { lift: 1, depth: 2 });
    }
    clay(ctx, COLOR.red, ellipse(0, 1, 16.5));
    clay(ctx, COLOR.paper, ellipse(0, 1, 12), { lift: 0, depth: 2 });
    line(ctx, LINE, 2.8, "M0,-6V1L5.5,4");
  },
  fickle: (ctx) => {
    for (const [color, width] of [[LINE, 13], [css(COLOR.gold), 7.5]] as const) line(ctx, color, width, "M-9,-9C-9,-23 11,-23 10,-9C9,-2 0,-2 0,6M0,17v0.1");
  },
  chatty: (ctx) => {
    // 김이 나는 찻잔
    line(ctx, "rgb(255 255 255 / 55%)", 2.6, "M-7,-10q-4,-5 0,-9M3,-10q-4,-5 0,-9");
    line(ctx, css(0xf3e6d0), 4.5, ellipse(14, 2, 6, 6.5));
    clay(ctx, 0xf3e6d0, "M-16,-7H13C13,8 8,14 -2,14C-11,14 -16,8 -16,-7Z", { inside: () => line(ctx, css(0xff8a3c), 3, "M-18,2H16") });
    fill(ctx, css(0x9a5a2e), ellipse(-1.5, -6, 12, 3));
  },
  tofu: (ctx) => {
    clay(ctx, 0xb98a5a, box(-21, 6, 42, 10, 4));
    clay(ctx, COLOR.paper, box(-17, -11, 34, 20, 5), { inside: () => line(ctx, "rgb(150 110 80 / 35%)", 1.8, "M0,-11V9M-17,-1H17") });
  },
  umbrella: (ctx) => {
    line(ctx, css(0xf3e6d0), 3.6, "M0,-4V14a5,5 0 0 1 -10,0");
    clay(ctx, 0x6fc0ee, "M-20,1A20,20 0 0 1 20,1Q13,-5 7,1Q0,-5 -7,1Q-13,-5 -20,1Z", { inside: () => line(ctx, "rgb(255 255 255 / 60%)", 2.2, "M-7,1Q-6,-14 0,-20Q6,-14 7,1") });
  },
  bread: (ctx) => {
    clay(ctx, 0xe0a45a, box(-21, -8, 42, 19, 9.5), { inside: () => line(ctx, css(0x9a5a22), 2.8, "M-12,-6l5,11M-2,-6l5,11M8,-6l5,11") });
  },
  moon: (ctx) => {
    // 밤에 읽는 책
    clay(ctx, 0x5563b8, box(-19, -13, 38, 28, 4));
    clay(ctx, 0xffe38a, "M4,-9A10,10 0 1 0 9,6A8.500,8.500 0 0 1 4,-9Z", { lift: 0.6, depth: 2 });
  },
  cat: (ctx) => {
    clay(ctx, 0xf4a65a, "M-17,-16L-7,-10Q0,-12 7,-10L17,-16C22,10 14,16 0,16C-14,16 -22,10 -17,-16Z", { inside: () => line(ctx, css(0xc9702c), 3, "M0,-13v6M-6,-12v4M6,-12v4") });
    for (const side of [-1, 1]) {
      fill(ctx, LINE, ellipse(side * 7, 1, 2.2, 3));
      line(ctx, "rgb(74 42 34 / 60%)", 1.2, `M${side * 11},6l${side * 9},-2M${side * 11},9l${side * 9},1`);
    }
    line(ctx, LINE, 1.8, "M-3,7q1.5,2 3,0q1.5,2 3,0");
  },
  lighthouse: (ctx) => {
    clay(ctx, COLOR.paper, "M-7,-8H7L11,17H-11Z", { inside: () => fill(ctx, css(COLOR.red), "M-10,-1H10L11,7H-11Z") });
    clay(ctx, COLOR.gold, box(-7, -17, 14, 10, 2), { lift: 1, depth: 2 });
    clay(ctx, COLOR.red, poly([-10, -16], [10, -16], [0, -25]), { lift: 1, depth: 2 });
  },
};

export function drawStar(ctx: Ctx, size: number): void {
  clay(ctx, 0xffe07a, star(0, size * 0.03, size / 2), { lift: 0.6, depth: 2 });
}

export type MorakMood = "calm" | "joy" | "surprise" | "gloomy";

/** 모락이가 차지하는 범위. scale 1에서의 길이다 */
export const MORAK = { top: -40, bottom: 34, halfWidth: 38 } as const;

/** 물방울 모양의 크림색 김 요정. 몸통 가운데가 (0, 0)이다 */
export function drawMorak(ctx: Ctx, scale: number, mood: MorakMood): void {
  at(ctx, 0, 0, () => {
    const cream = 0xfff6e2;
    const shade = 0xe0b99a;
    const arm = mood === "joy" ? -6 : mood === "surprise" ? 3 : 10;
    for (const side of [-1, 1]) clay(ctx, cream, ellipse(side * 28, arm, 6.5, 5.5), { shade, depth: 2.5, lift: 1.2 });
    clay(ctx, cream, "M4,-38C8,-24 28,-17 28,5C28,23 15,30 0,30C-15,30 -28,23 -28,5C-28,-15 -6,-17 -8,-33C-3,-31 1,-34 4,-38Z", { shade });
    clay(ctx, 0xff8a3c, "M10,20l12,-1 2,14 -11,1Z", { lift: 1, depth: 2.5 });
    clay(ctx, 0xff8a3c, "M-27,13Q0,23 27,13Q31,21 24,25Q0,33 -24,25Q-31,21 -27,13Z", { lift: 1, depth: 3 });
    for (const side of [-1, 1]) {
      const x = side * 9;
      fill(ctx, "rgb(255 130 95 / 55%)", ellipse(side * 17, 7, 4.6, 2.8));
      if (mood === "joy") line(ctx, LINE, 2.7, `M${x - 4},2q4,-6 8,0`);
      else if (mood === "gloomy") line(ctx, LINE, 2.7, `M${x - side * 4},-2L${x + side * 4},2`);
      else {
        const big = mood === "surprise" ? 1.25 : 1;
        fill(ctx, LINE, ellipse(x, 0, 3 * big, 4 * big));
        fill(ctx, "#fff", ellipse(x - 1, -1.6, 1.3 * big));
      }
    }
    if (mood === "joy") fill(ctx, css(0x8c2f35), "M-5,5Q0,7 5,5Q4.5,12 0,12Q-4.5,12 -5,5Z");
    else if (mood === "surprise") fill(ctx, css(0x8c2f35), ellipse(0, 9, 2.8, 3.6));
    else if (mood === "gloomy") line(ctx, LINE, 2.2, "M-4,10q4,-4 8,0");
    else line(ctx, LINE, 2.2, "M-4,6q4,4 8,0");
  }, scale);
}
