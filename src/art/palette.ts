import { BALANCE, type FillingId } from "../config/balance";
import type { Grade } from "../core/baking";

/** 포근한 밤 골목의 색. 남색 밤과 주황 불빛을 맞세운다 */
export const COLOR = {
  night: 0x141c3d,
  dusk: 0x2b3566,
  panel: 0x3a2a4a,
  iron: 0x4b4c5c,
  ironDark: 0x2c2d3a,
  hollow: 0x1d1826,
  steel: 0xa7a9b8,
  light: 0xff9a2e,
  gold: 0xffc94a,
  cream: 0xfff1d6,
  paper: 0xfffaf0,
  brown: 0xc4702c,
  wood: 0x8a4f2c,
  woodDark: 0x5b3019,
  floor: 0x4a2716,
  button: 0x6d3c22,
  red: 0xd9503f,
  /** 크림색 위의 글자 */
  ink: 0x4a2a22,
  /** 눈, 입처럼 가장 진한 선 */
  line: 0x2a1a22,
} as const;

/** 반죽색 -> 연노랑 -> 노릇노릇(완성) -> 탐. 뒤로 갈수록 어두워져 밝기만으로도 구분된다. */
export const BUN_COLOR: Record<Grade, number> = {
  under: 0xfffcf4,
  light: 0xfbdc96,
  perfect: 0xde9636,
  burnt: 0x3b2a28,
};

const COLOR_BLEND = 0.3;
const BURN_WARNING = 0.5;

/**
 * 단계마다 색이 하나씩 정해져 있고, 단계가 바뀐 직후에만 짧게 섞인다.
 * 타는 것만은 반대로 직전에 어두워지기 시작해, 노릇노릇해 보이는데 이미 탄 일이 없게 한다.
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

export function mix(from: number, to: number, t: number): number {
  const channel = (shift: number): number => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

export const FILLING_COLOR: Record<FillingId, number> = {
  redbean: 0xa92f45,
  custard: 0xf9c638,
  sweetpotato: 0x8c52b8,
  mintchoco: 0x36b58c,
  cheese: 0xff8f1f,
  secret: 0x3f78d8,
};

export const css = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;
