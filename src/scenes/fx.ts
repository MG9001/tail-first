import type { MorakMood } from "../art/people";
import type { Bun, Grade } from "../core/baking";
import type { FillingId } from "../config/balance";
import type { Customer, ShiftEvent } from "../core/shift";
import { morakMood } from "./moves";

const FLY_SEC = 0.24;
const LEAVE_SEC = 0.4;
const MOOD_SEC = 1.1;
const POP_SEC = 0.3;

type Point = readonly [number, number];

export interface Flight {
  filling: FillingId;
  grade: Grade;
  from: Point;
  to: Point;
  /** 시작과 끝의 붕어빵 폭 */
  widths: Point;
  /** 0에서 1까지. 음수면 아직 떠나지 않았다 */
  t: number;
}

export interface Ghost {
  seat: number;
  customer: Customer;
  t: number;
}

/**
 * 잠깐 보이고 사라지는 움직임. 규칙은 이미 끝난 일을 뒤따라 그리기만 하므로 누르기를 막지 않는다.
 * still이면(휴대폰의 "동작 줄이기") 날아가거나 미끄러지지 않는다.
 */
export class Fx {
  flights: Flight[] = [];
  ghosts: Ghost[] = [];
  private mood: MorakMood = "calm";
  private moodLeft = 0;
  private popLeft = 0;
  private last: readonly (Customer | null)[] = [];

  constructor(readonly still: boolean) {}

  step(deltaSec: number): void {
    const move = <T extends { t: number }>(items: T[], sec: number): T[] =>
      items.map((item) => ({ ...item, t: item.t + deltaSec / sec })).filter(({ t }) => t < 1);
    this.flights = move(this.flights, FLY_SEC);
    this.ghosts = move(this.ghosts, LEAVE_SEC);
    this.moodLeft = Math.max(this.moodLeft - deltaSec, 0);
    this.popLeft = Math.max(this.popLeft - deltaSec, 0);
  }

  fly(bun: Bun | { filling: FillingId; grade: Grade }, from: Point, to: Point, widths: Point, delaySec = 0): void {
    if (!this.still) this.flights.push({ ...bun, from, to, widths, t: -delaySec / FLY_SEC });
  }

  /** 자리가 비거나 다른 손님으로 바뀌면 앞 손님이 떠나는 모습을 남긴다 */
  watchSeats(seats: readonly (Customer | null)[]): void {
    this.last.forEach((customer, seat) => {
      if (customer !== null && seats[seat]?.id !== customer.id) this.ghosts.push({ seat, customer, t: 0 });
    });
    this.last = seats;
  }

  react(event: ShiftEvent): void {
    const mood = morakMood(event);
    if (mood !== null) {
      this.mood = mood;
      this.moodLeft = MOOD_SEC;
    }
    if (event.type === "completed" && event.combo > 0) this.popLeft = POP_SEC;
  }

  get morak(): MorakMood {
    return this.moodLeft > 0 ? this.mood : "calm";
  }

  /** 콤보 글자가 커졌다 돌아오는 배율 */
  get comboScale(): number {
    return this.still ? 1 : 1 + 0.35 * Math.sin((Math.PI * this.popLeft) / POP_SEC);
  }
}

export const easeOut = (t: number): number => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

/** 날아가는 붕어빵의 지금 자리. 살짝 솟았다 떨어진다 */
export function flightAt({ from, to, widths, t }: Flight): { x: number; y: number; width: number } {
  const p = easeOut(t);
  const mix = ([a, b]: Point): number => a + (b - a) * p;
  return {
    x: mix([from[0], to[0]]),
    y: mix([from[1], to[1]]) - Math.sin(Math.PI * p) * 26,
    width: mix(widths),
  };
}
