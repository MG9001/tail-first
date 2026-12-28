import { BALANCE } from "../../config/balance";
import type { TraitId, Visitor } from "../orders";
import type { ShiftRules, ShiftState } from "../shift";

const TRAITS: readonly TraitId[] = ["hasty", "fickle", "chatty"];

export type Difficulty = "normal" | "hard";
export type UpgradeId = (typeof BALANCE.upgrades)[number]["id"];
/** 최고 기록을 따로 남기는 단위 */
export type RecordKey = "normal" | "relaxed" | "hard";

export interface ScoreOptions {
  readonly difficulty: Difficulty;
  /** 여유 모드. 하드에는 적용하지 않는다 */
  readonly relaxed: boolean;
  /** 산 장비. 모르는 것은 무시한다 */
  readonly upgrades: readonly string[];
  readonly regulars: readonly Visitor[];
}

export const recordKey = ({ difficulty, relaxed }: Pick<ScoreOptions, "difficulty" | "relaxed">): RecordKey =>
  difficulty === "hard" ? "hard" : relaxed ? "relaxed" : "normal";

/** rampSec 동안 from에서 to까지 고르게 바뀌고 그 뒤로 그대로다 */
const ramp = ({ from, to }: { from: number; to: number }, elapsed: number): number =>
  from + (to - from) * Math.min(elapsed / BALANCE.score.rampSec, 1);

export const livesLeft = (state: ShiftState, lives: number = BALANCE.score.lives): number =>
  Math.max(0, lives - state.misses);

/** 난이도, 여유 모드, 장비를 합쳐 점수 모드 "오늘의 장사" 한 판의 규칙을 만든다 */
export function createScoreRules(options: ScoreOptions): ShiftRules {
  const { score, hard, relaxed, regularFirst, tray, doneness, mold } = BALANCE;
  const isHard = options.difficulty === "hard";
  const isRelaxed = recordKey(options) === "relaxed";
  const owns = (id: UpgradeId): boolean => options.upgrades.includes(id);

  const level = isHard ? hard : score;
  const { columns, rows } = isHard ? hard.mold : mold;
  const lives = isRelaxed ? score.relaxed.lives : score.lives;
  const patienceRate = isRelaxed ? score.relaxed.patienceRate : 1;
  return {
    moldCount: columns * rows,
    heatRate: isHard ? hard.heatRate : isRelaxed ? score.relaxed.heatRate : score.heatRate,
    perfectTo: owns("thickMold") ? doneness.perfectToUpgraded : doneness.perfectTo,
    trayCapacity: isHard ? hard.tray : owns("wideTray") ? tray.upgraded : tray.initial,
    seats: isHard ? hard.maxWaiting : BALANCE.customers.maxWaiting,
    lives,
    queueMax: score.queueMax,
    firstArrivalSec: score.firstArrivalSec,
    traitChance: score.traitChance,
    regularEvery: score.regularEvery,
    regulars: options.regulars,
    regularBonusWithinSec: isHard
      ? hard.regularBonusWithinSec
      : isRelaxed
        ? relaxed.regularBonusWithinSec
        : regularFirst.bonusWithinSec,
    arrivalSec: (elapsed) => ramp(level.arrivalSec, elapsed),
    patienceSec: (elapsed) => ramp(level.patienceSec, elapsed) * patienceRate,
    orderMax: (elapsed) => {
      const { first, later, laterFromSec } = level.orderMax;
      return elapsed < laterFromSec ? first : later;
    },
    openFillings: (points) =>
      BALANCE.fillings.filter((f) => points >= f.unlockScore).map((f) => f.id),
    openTraits: (elapsed) => TRAITS.filter((id) => elapsed >= BALANCE.traits[id].unlockSec),
    isOver: (state) => livesLeft(state, lives) === 0,
  };
}

/** 장비도 수첩도 없는 일반 난이도 */
export const SCORE_RULES: ShiftRules = createScoreRules({
  difficulty: "normal",
  relaxed: false,
  upgrades: [],
  regulars: [],
});
