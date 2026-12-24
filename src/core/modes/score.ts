import { BALANCE } from "../../config/balance";
import type { TraitId } from "../orders";
import type { ShiftRules, ShiftState } from "../shift";

const TRAITS: readonly TraitId[] = ["hasty", "fickle", "chatty"];

/** rampSec 동안 from에서 to까지 고르게 바뀌고 그 뒤로 그대로다 */
const ramp = ({ from, to }: { from: number; to: number }, elapsed: number): number =>
  from + (to - from) * Math.min(elapsed / BALANCE.score.rampSec, 1);

export const livesLeft = (state: ShiftState): number =>
  Math.max(0, BALANCE.score.lives - state.misses);

/** 점수 모드 "오늘의 장사"의 일반 난이도 */
export const SCORE_RULES: ShiftRules = {
  moldCount: BALANCE.mold.columns * BALANCE.mold.rows,
  heatRate: 1,
  perfectTo: BALANCE.doneness.perfectTo,
  trayCapacity: BALANCE.tray.initial,
  seats: BALANCE.customers.maxWaiting,
  queueMax: BALANCE.score.queueMax,
  firstArrivalSec: BALANCE.score.firstArrivalSec,
  traitChance: BALANCE.score.traitChance,
  regularEvery: BALANCE.score.regularEvery,
  regulars: [],
  regularBonusWithinSec: BALANCE.regularFirst.bonusWithinSec,
  arrivalSec: (elapsed) => ramp(BALANCE.score.arrivalSec, elapsed),
  patienceSec: (elapsed) => ramp(BALANCE.score.patienceSec, elapsed),
  orderMax: (elapsed) => {
    const { first, later, laterFromSec } = BALANCE.score.orderMax;
    return elapsed < laterFromSec ? first : later;
  },
  openFillings: (score) => BALANCE.fillings.filter((f) => score >= f.unlockScore).map((f) => f.id),
  openTraits: (elapsed) => TRAITS.filter((id) => elapsed >= BALANCE.traits[id].unlockSec),
  isOver: (state) => livesLeft(state) === 0,
};
