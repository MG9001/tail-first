import type { Rng } from "../src/core/orders";

/** 시드가 같으면 같은 수열을 내는 mulberry32 */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 정해 둔 값을 차례로 낸다. 모자라면 실패한다 */
export function sequence(...values: number[]): Rng {
  let i = 0;
  return () => {
    const value = values[i++];
    if (value === undefined) throw new Error("rng 값이 모자람");
    return value;
  };
}
