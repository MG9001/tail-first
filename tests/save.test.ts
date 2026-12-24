import { describe, expect, it } from "vitest";
import {
  applyRun,
  createSave,
  finishTutorial, keepRegulars,
  parseSave,
  type SaveData,
} from "../src/storage/save";

/** 모든 항목이 기본값이 아닌 저장 */
const full: SaveData = {
  version: 1,
  tutorialDone: true,
  wallet: 10,
  upgrades: ["mold"],
  best: {
    normal: { score: 100, combo: 5 },
    relaxed: { score: 30, combo: 2 },
    hard: { score: 40, combo: 3 },
  },
  hardUnlocked: true,
  story: { currentDay: 3, dayRecords: { 1: { stars: 2, bestEarned: 50 } } },
  perfectByRegular: { a: 4 },
  settings: { sound: false, vibration: false, largeText: true, relaxed: true },
};

const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("createSave", () => {
  it("처음 값", () => {
    const empty = { score: 0, combo: 0 };
    expect(createSave()).toEqual({
      version: 1,
      tutorialDone: false,
      wallet: 0,
      upgrades: [],
      best: { normal: empty, relaxed: empty, hard: empty },
      hardUnlocked: false,
      story: { currentDay: 1, dayRecords: {} },
      perfectByRegular: {},
      settings: { sound: true, vibration: true, largeText: false, relaxed: false },
    });
  });
});

describe("parseSave", () => {
  it("JSON으로 오가도 같다", () => {
    expect(parseSave(roundTrip(createSave()))).toEqual(createSave());
    expect(parseSave(roundTrip(full))).toEqual(full);
  });

  it.each([undefined, null, "x", 3, [], { version: 2 }, { ...full, version: 2 }])(
    "%j 이면 전부 기본값",
    (raw) => {
      expect(parseSave(raw)).toEqual(createSave());
    },
  );

  it.each([-5, NaN, Infinity, "3", null])("wallet이 %s 이면 0이고 나머지는 유지", (wallet) => {
    expect(parseSave({ ...full, wallet })).toEqual({ ...full, wallet: 0 });
  });

  it("best가 없으면 0", () => {
    const { best: _, ...rest } = full;
    expect(parseSave(rest)).toEqual({ ...full, best: createSave().best });
  });

  it("틀린 기록 하나만 0", () => {
    const best = { ...full.best, normal: { score: -1, combo: 5 }, hard: "x" };
    expect(parseSave({ ...full, best }).best).toEqual({
      normal: { score: 0, combo: 5 },
      relaxed: { score: 30, combo: 2 },
      hard: { score: 0, combo: 0 },
    });
  });

  it("다른 항목도 틀린 것만 기본값", () => {
    const parsed = parseSave({
      ...full,
      tutorialDone: "yes",
      upgrades: ["mold", 3],
      hardUnlocked: 1,
      story: { currentDay: 0, dayRecords: { 1: { stars: 4, bestEarned: 1 }, 2: full.story.dayRecords[1], x: full.story.dayRecords[1] } },
      perfectByRegular: { a: 4, b: -1 },
      settings: { ...full.settings, sound: "on" },
    });

    expect(parsed).toEqual({
      ...full,
      tutorialDone: false,
      upgrades: ["mold"],
      hardUnlocked: false,
      story: { currentDay: 1, dayRecords: { 2: { stars: 2, bestEarned: 50 } } },
      perfectByRegular: { a: 4 },
      settings: { ...full.settings, sound: true },
    });
  });

  it("읽다가 오류가 나도 던지지 않는다", () => {
    const raw = {
      version: 1,
      get wallet(): number {
        throw new Error("깨짐");
      },
    };
    expect(parseSave(raw)).toEqual(createSave());
  });
});

describe("finishTutorial", () => {
  it("튜토리얼 완료만 바꾸고 입력은 그대로", () => {
    const save = createSave();
    expect(finishTutorial(save)).toEqual({ ...createSave(), tutorialDone: true });
    expect(save).toEqual(createSave());
  });
});

describe("applyRun", () => {
  it("지갑에 더하고 최고 점수와 콤보를 따로 남긴다", () => {
    const before = structuredClone(full);

    const after = applyRun(full, { score: 80, combo: 7 });
    expect(after).toEqual({
      ...full,
      wallet: 90,
      best: { ...full.best, normal: { score: 100, combo: 7 } },
    });
    expect(applyRun(after, { score: 120, combo: 2 }).best.normal).toEqual({ score: 120, combo: 7 });
    expect(full).toEqual(before);
  });
});

describe("keepRegulars", () => {
  it("수첩에 없는 단골의 기록만 지운다", () => {
    const save = { ...createSave(), wallet: 5, perfectByRegular: { a: 3, b: 4 } };
    expect(keepRegulars(save, ["b", "c"])).toEqual({ ...save, perfectByRegular: { b: 4 } });
  });
});
