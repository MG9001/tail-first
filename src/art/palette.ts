import { BALANCE, type FillingId } from "../config/balance";
import type { Grade } from "../core/baking";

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
export const BUN_COLOR: Record<Grade, number> = {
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

export const FILLING_COLOR: Record<FillingId, number> = {
  redbean: 0x9c2f3f,
  custard: 0xf7c53b,
  sweetpotato: 0x8f5bb0,
  mintchoco: 0x3fb58a,
  cheese: 0xff8a1f,
  secret: 0x3d6fc4,
};

export const css = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;
