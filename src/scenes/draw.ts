import type Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import type { Grade, Mold } from "../core/baking";
import type { Rect } from "./view";

export type G = Phaser.GameObjects.Graphics;

export const COLOR = {
  night: 0x1f2a44,
  panel: 0x2c3a5c,
  iron: 0x4a5573,
  ironDark: 0x141c30,
  light: 0xf28c38,
  cream: 0xfff3dc,
  brown: 0xa85e2a,
} as const;

/** 반죽색 -> 노릇 -> 갈색(완성) -> 탐. 뒤로 갈수록 어두워져 밝기만으로도 구분된다. */
const BUN_COLOR: Record<Grade, number> = {
  under: COLOR.cream,
  light: 0xf2b347,
  perfect: COLOR.brown,
  burnt: 0x1c1716,
};

const COLOR_BLEND = 0.3;
const BURN_WARNING = 0.5;

/**
 * 단계마다 색이 하나씩 정해져 있고, 단계가 바뀐 직후에만 짧게 섞인다.
 * 타는 것만은 반대로 직전에 어두워지기 시작해, 갈색으로 보이는데 이미 탄 일이 없게 한다.
 */
export function bakeColor(doneness: number, perfectTo: number): number {
  const { lightFrom, perfectFrom } = BALANCE.doneness;
  const steps: readonly (readonly [number, Grade])[] = [
    [lightFrom, "light"],
    [perfectFrom, "perfect"],
    [perfectTo - BURN_WARNING, "burnt"],
  ];
  let color = BUN_COLOR.under;
  for (const [from, grade] of steps) {
    if (doneness < from) break;
    const blend = grade === "burnt" ? BURN_WARNING : COLOR_BLEND;
    color = mix(color, BUN_COLOR[grade], Math.min((doneness - from) / blend, 1));
  }
  return color;
}

function mix(from: number, to: number, t: number): number {
  const channel = (shift: number): number => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

const FILLING_COLOR: Record<FillingId, number> = {
  redbean: 0x9c2f3f,
  custard: 0xf7c53b,
  sweetpotato: 0x8f5bb0,
  mintchoco: 0x3fb58a,
  cheese: 0xff8a1f,
  secret: 0x3d6fc4,
};

export function panel(g: G, r: Rect, color: number, radius = 12): void {
  g.fillStyle(color).fillRoundedRect(r.x, r.y, r.w, r.h, radius);
}

/** 붕어빵 모양. 가운데 좌표와 전체 폭을 받는다. facing이 -1이면 좌우를 뒤집는다. */
export function bun(g: G, x: number, y: number, width: number, color: number, facing: 1 | -1 = 1): void {
  const h = width * 0.52;
  const tail = width * facing;
  g.fillStyle(color);
  g.fillTriangle(x + tail * 0.18, y, x + tail * 0.5, y - h * 0.48, x + tail * 0.5, y + h * 0.48);
  g.fillEllipse(x - tail * 0.1, y, width * 0.78, h);
  g.fillStyle(COLOR.ironDark).fillCircle(x - tail * 0.34, y - h * 0.12, Math.max(width * 0.03, 1.2));
}

export function gradedBun(
  g: G,
  x: number,
  y: number,
  width: number,
  grade: Grade,
  filling: FillingId,
): void {
  bun(g, x, y, width, BUN_COLOR[grade]);
  stamp(g, x - width * 0.06, y, width * 0.3, filling);
}

/** 틀 한 칸과 그 안의 붕어빵. perfectTo부터 탄 색이다. */
export function drawMold(g: G, r: Rect, mold: Mold, perfectTo: number): void {
  const x = r.x + r.w / 2;
  const y = r.y + r.h / 2;
  const width = Math.min(r.w * 0.86, r.h * 1.45);

  panel(g, r, COLOR.iron);
  if (mold.phase === "empty") {
    bun(g, x, y, width, COLOR.panel);
    return;
  }
  if (mold.phase === "battered") {
    bun(g, x, y, width, COLOR.cream);
    return;
  }

  // 지금 익는 면을 크게 보여 준다. 뒤집으면 좌우가 바뀌고, 먼저 익힌 앞면 색은 아래 테두리로 남는다.
  const flipped = mold.phase === "cookingBack";
  const facing = flipped ? -1 : 1;
  if (flipped) bun(g, x, y + width * 0.07, width, bakeColor(mold.front, perfectTo), facing);
  bun(g, x, y, width, bakeColor(flipped ? mold.back : mold.front, perfectTo), facing);
  stamp(g, x - width * 0.06 * facing, y, width * 0.24, mold.filling!);
}

/** 속재료 무늬. 색을 구분하지 못해도 모양으로 알 수 있어야 한다. */
export function stamp(g: G, x: number, y: number, size: number, filling: FillingId): void {
  const r = size / 2;
  g.fillStyle(COLOR.cream).fillCircle(x, y, r * 1.15);
  g.lineStyle(Math.max(size * 0.07, 1), COLOR.ironDark).strokeCircle(x, y, r * 1.15);
  g.fillStyle(FILLING_COLOR[filling]);
  switch (filling) {
    case "redbean": // 점 셋
      g.fillCircle(x, y - r * 0.45, r * 0.32);
      g.fillCircle(x - r * 0.45, y + r * 0.35, r * 0.32);
      g.fillCircle(x + r * 0.45, y + r * 0.35, r * 0.32);
      break;
    case "custard": // 물결 둘
      for (const dy of [-0.35, 0.35]) {
        wave(g, x - r * 0.75, y + dy * r, r * 1.5, r * 0.22, Math.max(size * 0.2, 2), FILLING_COLOR.custard, true);
      }
      break;
    case "sweetpotato": // 길쭉한 타원
      g.fillEllipse(x, y, r * 0.95, r * 1.7);
      break;
    case "mintchoco": // 십자
      g.fillRect(x - r * 0.25, y - r * 0.75, r * 0.5, r * 1.5);
      g.fillRect(x - r * 0.75, y - r * 0.25, r * 1.5, r * 0.5);
      break;
    case "cheese": // 세모
      g.fillTriangle(x, y - r * 0.8, x - r * 0.8, y + r * 0.55, x + r * 0.8, y + r * 0.55);
      break;
    case "secret": // 별
      g.fillPoints(star(x, y, r * 0.9), true);
      break;
  }
}

export function star(x: number, y: number, radius: number): Phaser.Math.Vector2[] {
  return Array.from({ length: 10 }, (_, i) => {
    const length = i % 2 === 0 ? radius : radius * 0.45;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    return { x: x + Math.cos(angle) * length, y: y + Math.sin(angle) * length } as Phaser.Math.Vector2;
  });
}

function wave(
  g: G,
  x: number,
  y: number,
  length: number,
  amplitude: number,
  thickness: number,
  color: number,
  outlined = false,
): void {
  const path = (): void => {
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const px = x + (length * i) / 12;
      const py = y + Math.sin((i / 12) * Math.PI * 2) * amplitude;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
  };
  if (outlined) {
    g.lineStyle(thickness + 2, COLOR.ironDark);
    path();
  }
  g.lineStyle(thickness, color);
  path();
}
