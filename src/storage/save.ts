import { BALANCE } from "../config/balance";
import type { RecordKey, UpgradeId } from "../core/modes/score";

/** GAME_SPEC.md 6장의 저장 형식. 다음 단계에서 쓸 항목도 처음부터 둔다 */
export interface BestRecord {
  readonly score: number;
  readonly combo: number;
}

export interface DayRecord {
  readonly stars: 1 | 2 | 3;
  readonly bestEarned: number;
}

export interface Settings {
  readonly sound: boolean;
  readonly vibration: boolean;
  readonly largeText: boolean;
  readonly relaxed: boolean;
}

export interface SaveData {
  readonly version: 1;
  readonly tutorialDone: boolean;
  readonly wallet: number;
  readonly upgrades: readonly string[];
  readonly best: Readonly<Record<RecordKey, BestRecord>>;
  readonly hardUnlocked: boolean;
  readonly story: {
    readonly currentDay: number;
    readonly dayRecords: Readonly<Record<number, DayRecord>>;
  };
  readonly perfectByRegular: Readonly<Record<string, number>>;
  readonly settings: Settings;
}

export interface RunResult {
  readonly score: number;
  readonly combo: number;
  /** 수첩의 단골(id)에게 준 딱 좋은 붕어빵 수 */
  readonly perfects: Readonly<Record<string, number>>;
}

export function createSave(): SaveData {
  return {
    version: 1,
    tutorialDone: false,
    wallet: 0,
    upgrades: [],
    best: {
      normal: { score: 0, combo: 0 },
      relaxed: { score: 0, combo: 0 },
      hard: { score: 0, combo: 0 },
    },
    hardUnlocked: false,
    story: { currentDay: 1, dayRecords: {} },
    perfectByRegular: {},
    settings: { sound: true, vibration: true, largeText: false, relaxed: false },
  };
}

type Fields = Readonly<Record<string, unknown>>;

/** 객체가 아니면 빈 객체로 읽어 항목마다 기본값이 되게 한다 */
const fields = (value: unknown): Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : {};

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const count = (value: unknown, fallback = 0): number => (isCount(value) ? value : fallback);

const flag = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const bestRecord = (value: unknown): BestRecord => {
  const { score, combo } = fields(value);
  return { score: count(score), combo: count(combo) };
};

/** 틀린 날짜 기록은 뺀다 */
function dayRecords(value: unknown): Record<number, DayRecord> {
  const records: Record<number, DayRecord> = {};
  for (const [day, record] of Object.entries(fields(value))) {
    const { stars, bestEarned } = fields(record);
    const known = stars === 1 || stars === 2 || stars === 3;
    if (Number.isInteger(Number(day)) && known && isCount(bestEarned)) {
      records[Number(day)] = { stars, bestEarned };
    }
  }
  return records;
}

function readSave(raw: unknown): SaveData {
  const base = createSave();
  const data = fields(raw);
  if (data.version !== 1) return base;

  const best = fields(data.best);
  const story = fields(data.story);
  const settings = fields(data.settings);
  return {
    version: 1,
    tutorialDone: flag(data.tutorialDone, base.tutorialDone),
    wallet: count(data.wallet),
    upgrades: Array.isArray(data.upgrades)
      ? data.upgrades.filter((id): id is string => typeof id === "string")
      : base.upgrades,
    best: {
      normal: bestRecord(best.normal),
      relaxed: bestRecord(best.relaxed),
      hard: bestRecord(best.hard),
    },
    hardUnlocked: flag(data.hardUnlocked, base.hardUnlocked),
    story: {
      currentDay: count(story.currentDay) || base.story.currentDay,
      dayRecords: dayRecords(story.dayRecords),
    },
    perfectByRegular: Object.fromEntries(
      Object.entries(fields(data.perfectByRegular)).filter((entry): entry is [string, number] =>
        isCount(entry[1]),
      ),
    ),
    settings: {
      sound: flag(settings.sound, base.settings.sound),
      vibration: flag(settings.vibration, base.settings.vibration),
      largeText: flag(settings.largeText, base.settings.largeText),
      relaxed: flag(settings.relaxed, base.settings.relaxed),
    },
  };
}

/** 저장된 값을 검사한다. 틀린 항목만 기본값으로 바꾸고, 어떤 입력에도 던지지 않는다 */
export function parseSave(raw: unknown): SaveData {
  try {
    return readSave(raw);
  } catch {
    return createSave();
  }
}

export function finishTutorial(save: SaveData): SaveData {
  return { ...save, tutorialDone: true };
}

/** 점수 모드 한 판의 결과를 반영한다. 최고 점수와 최고 콤보는 따로 남긴다 */
export function applyRun(save: SaveData, run: RunResult, record: RecordKey): SaveData {
  const best = save.best[record];
  const perfectByRegular = { ...save.perfectByRegular };
  for (const [id, count] of Object.entries(run.perfects)) {
    perfectByRegular[id] = (perfectByRegular[id] ?? 0) + count;
  }
  return {
    ...save,
    wallet: save.wallet + run.score,
    best: {
      ...save.best,
      [record]: {
        score: Math.max(best.score, run.score),
        combo: Math.max(best.combo, run.combo),
      },
    },
    hardUnlocked:
      isHardUnlocked(save) || (record === "normal" && run.score >= BALANCE.hard.unlockScore),
    perfectByRegular,
  };
}

/** 하드가 생기기 전에 세운 기록도 인정한다 */
export const isHardUnlocked = (save: SaveData): boolean =>
  save.hardUnlocked || save.best.normal.score >= BALANCE.hard.unlockScore;

/** 이미 샀거나 온기가 모자라면 받은 그대로 돌려준다 */
export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  const { cost } = BALANCE.upgrades.find((upgrade) => upgrade.id === id)!;
  if (save.upgrades.includes(id) || save.wallet < cost) return save;
  return { ...save, wallet: save.wallet - cost, upgrades: [...save.upgrades, id] };
}

export const hasMemoryCard = (save: SaveData, id: string): boolean =>
  (save.perfectByRegular[id] ?? 0) >= BALANCE.memoryCardPerfectCount;

export const changeSettings = (save: SaveData, change: Partial<Settings>): SaveData => ({
  ...save,
  settings: { ...save.settings, ...change },
});

/** 수첩에서 지운 단골의 기록을 지운다. ids는 수첩에 남은 단골이다 */
export function keepRegulars(save: SaveData, ids: readonly string[]): SaveData {
  const kept = Object.entries(save.perfectByRegular).filter(([id]) => ids.includes(id));
  return { ...save, perfectByRegular: Object.fromEntries(kept) };
}
