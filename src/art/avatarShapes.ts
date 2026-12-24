import type { Avatar } from "../core/pack";

/**
 * 얼굴 반지름이 1이고 가운데가 (0, 0)인 좌표의 도형. 아래쪽이 +y다.
 * 영업 화면(Phaser)과 수첩 화면(SVG)이 같은 목록을 그린다.
 */
export type Shape = { readonly color: number; /** 있으면 채우지 않고 이 굵기로 테두리만 */ readonly line?: number } & (
  | { readonly kind: "circle"; readonly x: number; readonly y: number; readonly r: number }
  | { readonly kind: "rect"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly radius: number }
  | { readonly kind: "poly"; readonly points: readonly (readonly [number, number])[] }
);

export interface AvatarShapes {
  /** 몸과 얼굴보다 먼저 그린다 */
  readonly back: readonly Shape[];
  /** 눈과 입까지 그린 뒤에 그린다 */
  readonly front: readonly Shape[];
}

const DARK_HAIR = 0x4a3426;
const WHITE_HAIR = 0xe6e1d8;
const GLASSES = 0x141c30;
const KNIT = 0x8f3f5e;
const VISOR = 0x3d6fc4;
const BERET = 0x6b4a8a;
const PARTY = 0xf7c53b;
const CREAM = 0xfff3dc;
const ORANGE = 0xf28c38;
const GREEN = 0x3f9a6b;
const RED = 0xc9483f;

/** 골목 주민이 단골 역할을 할 때의 차림 */
export const ALLEY_AVATAR: Avatar = { hair: 0, glasses: 0, hat: 0, scarf: 1 };

const circle = (x: number, y: number, r: number, color: number, line?: number): Shape => ({
  kind: "circle", x, y, r, color, ...(line === undefined ? {} : { line }),
});
const rect = (x: number, y: number, w: number, h: number, color: number, radius = 0, line?: number): Shape => ({
  kind: "rect", x, y, w, h, radius, color, ...(line === undefined ? {} : { line }),
});
const poly = (color: number, ...points: [number, number][]): Shape => ({ kind: "poly", points, color });

/** 원에서 y가 bottom보다 위인 부분 */
function cap(radius: number, bottom: number, color: number): Shape {
  const from = Math.PI + Math.asin(-bottom / radius);
  const to = Math.PI * 3 - from;
  const steps = 16;
  return poly(
    color,
    ...Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const angle = from + ((to - from) * i) / steps;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }),
  );
}

/** 모자를 쓰면 위로 솟은 곱슬은 모자에 눌려 보이지 않는다 */
function curls(color: number, covered: boolean): Shape[] {
  return [185, 212, 240, 270, 300, 328, 355]
    .map((degree) => (degree * Math.PI) / 180)
    .map((angle) => circle(Math.cos(angle) * 0.86, Math.sin(angle) * 0.82, 0.3, color))
    .filter((shape) => !covered || (shape.kind === "circle" && shape.y > -0.55));
}

function hairShapes(hair: number, covered: boolean): AvatarShapes {
  switch (hair) {
    case 1:
      return { back: [], front: [cap(1.04, -0.5, DARK_HAIR)] };
    case 2:
      return {
        back: [circle(0, 0, 1.14, DARK_HAIR), rect(-1.14, 0, 2.28, 0.8, DARK_HAIR, 0.2)],
        front: [cap(1.04, -0.46, DARK_HAIR)],
      };
    case 3:
      return {
        back: [circle(0, 0, 1.14, DARK_HAIR), rect(-1.24, 0, 2.48, 1.6, DARK_HAIR, 0.3)],
        front: [cap(1.04, -0.46, DARK_HAIR)],
      };
    case 4:
      return { back: [], front: curls(DARK_HAIR, covered) };
    case 5:
      return { back: [], front: curls(WHITE_HAIR, covered) };
    default:
      return { back: [], front: [] };
  }
}

function glassesShapes(glasses: number): Shape[] {
  if (glasses === 0) return [];
  const bridge = rect(-0.1, -0.15, 0.2, 0.07, GLASSES);
  const lens = (x: number): Shape =>
    glasses === 1
      ? circle(x, -0.12, 0.31, GLASSES, 0.08)
      : rect(x - 0.31, -0.38, 0.62, 0.5, GLASSES, 0.06, 0.08);
  return [lens(-0.4), lens(0.4), bridge];
}

function hatShapes(hat: number): Shape[] {
  switch (hat) {
    case 1:
      return [
        cap(1.08, -0.5, KNIT),
        rect(-1.04, -0.64, 2.08, 0.26, CREAM, 0.1),
        circle(0, -1.08, 0.18, CREAM),
      ];
    case 2:
      return [cap(1.08, -0.5, VISOR), rect(-0.3, -0.6, 1.7, 0.17, GLASSES, 0.08)];
    case 3:
      return [
        poly(
          BERET,
          ...Array.from({ length: 20 }, (_, i): [number, number] => {
            const angle = (i * Math.PI) / 10;
            return [-0.12 + Math.cos(angle) * 1.08, -0.76 + Math.sin(angle) * 0.34];
          }),
        ),
        rect(-0.18, -1.2, 0.12, 0.2, BERET),
      ];
    default:
      return [];
  }
}

/** 생일 고깔. 말풍선 꼬리를 피해 오른쪽으로 기운다 */
const PARTY_HAT: readonly Shape[] = [
  poly(PARTY, [-0.6, -0.68], [0.62, -0.5], [0.42, -1.3]),
  poly(RED, [-0.26, -0.89], [0.57, -0.72], [0.52, -0.94], [0.08, -1.04]),
  circle(0.42, -1.28, 0.13, CREAM),
];

function scarfShapes(scarf: number): Shape[] {
  if (scarf === 0) return [];
  const color = scarf === 1 ? ORANGE : scarf === 2 ? GREEN : RED;
  const wrap = rect(-0.85, 0.78, 1.7, 0.36, color, 0.15);
  const tail = rect(0.3, 0.9, 0.36, 0.75, color);
  if (scarf !== 3) return [wrap, tail];
  const stripes = [-0.6, -0.2, 0.2].map((x) => rect(x, 0.78, 0.16, 0.36, CREAM));
  return [wrap, ...stripes, tail, rect(0.3, 1.2, 0.36, 0.14, CREAM), rect(0.3, 1.44, 0.36, 0.14, CREAM)];
}

export function avatarShapes(avatar: Avatar, birthday = false): AvatarShapes {
  const hair = hairShapes(avatar.hair, birthday || avatar.hat !== 0);
  return {
    back: hair.back,
    front: [
      ...scarfShapes(avatar.scarf),
      ...hair.front,
      ...glassesShapes(avatar.glasses),
      ...(birthday ? PARTY_HAT : hatShapes(avatar.hat)),
    ],
  };
}
