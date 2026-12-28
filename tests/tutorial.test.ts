import { describe, expect, it } from "vitest";
import { BALANCE } from "../src/config/balance";
import { createMold } from "../src/core/baking";
import {
  advanceTutorial,
  chooseTutorialFilling,
  createTutorial,
  tapTutorialMold,
  tapTutorialSeat,
  TUTORIAL_FILLING,
  TUTORIAL_MOLD,
  TUTORIAL_RULES,
  tutorialGuide,
  tutorialStep,
  tutorialTarget,
  type TutorialState,
} from "../src/core/tutorial";

const STEP = 0.1;

function wait(t: TutorialState, seconds: number): TutorialState {
  for (let i = 0; i < Math.round(seconds / STEP); i++) t = advanceTutorial(t, STEP);
  return t;
}

const tap = (t: TutorialState) => tapTutorialMold(t, TUTORIAL_MOLD);
const mold = (t: TutorialState) => t.shift.molds[TUTORIAL_MOLD]!;
const middle = Math.floor(BALANCE.customers.maxWaiting / 2);

/** 팥을 넣어 앞면이 익기 시작한 상태 */
function filled(): TutorialState {
  const poured = tap(chooseTutorialFilling(createTutorial(), TUTORIAL_FILLING));
  return tap(wait(poured, 0.5));
}

/** 앞면과 뒷면을 주어진 시간만큼 굽고 꺼낸다 */
const bake = (front: number, back: number) => tap(wait(tap(wait(filled(), front)), back));

/** 익힘 값을 바로 넣는다 */
function withMold(phase: "cookingFront" | "cookingBack", front: number, back: number): TutorialState {
  const t = filled();
  const molds = t.shift.molds.map((m, i) => (i === TUTORIAL_MOLD ? { ...m, phase, front, back } : m));
  return { ...t, shift: { ...t.shift, molds } };
}

describe("createTutorial", () => {
  it("팥 하나를 주문한 손님이 가운데 자리에 서 있고 반죽부터 안내한다", () => {
    const t = createTutorial();
    expect(TUTORIAL_MOLD).toBe(Math.floor(BALANCE.mold.columns / 2));
    expect(TUTORIAL_FILLING).toBe("redbean");
    expect(t.shift.seats.map((c) => c !== null)).toEqual(
      t.shift.seats.map((_, i) => i === middle),
    );
    expect(t.shift.seats[middle]).toMatchObject({ order: { redbean: 1 }, patience: Infinity });
    expect(t).toMatchObject({ filling: null, failed: null });
    expect(tutorialStep(t)).toBe("pour");
    expect(tutorialGuide(t)).toBe("빈 틀을 눌러 반죽을 부어요");
  });

  it("열린 속은 팥 하나이고 끝나지 않는다", () => {
    expect(TUTORIAL_RULES.openFillings(10000)).toEqual(["redbean"]);
    expect(TUTORIAL_RULES.isOver(createTutorial().shift)).toBe(false);
  });
});

describe("진행", () => {
  it("처음부터 끝까지 한 단계씩 안내한다", () => {
    const seen: [string, string][] = [];
    const note = (t: TutorialState) => {
      seen.push([tutorialStep(t), tutorialGuide(t)]);
      return t;
    };
    let t = note(createTutorial());
    t = note(tap(t));
    t = note(chooseTutorialFilling(wait(t, 0.5), "redbean"));
    t = note(tap(t));
    t = note(wait(t, 5));
    t = note(tap(t));
    t = note(wait(t, 5));
    t = note(tap(t));
    t = note(tapTutorialSeat(t, middle));
    expect(seen).toEqual([
      ["pour", "빈 틀을 눌러 반죽을 부어요"],
      ["choose", "아래에서 팥을 골라요"],
      ["fill", "틀을 눌러 팥을 넣어요"],
      ["waitFront", "노릇노릇해질 때까지 기다려요"],
      ["flip", "노릇노릇해요! 눌러서 뒤집어요"],
      ["waitBack", "뒷면도 노릇노릇해질 때까지 기다려요"],
      ["takeOut", "뒷면도 노릇노릇! 눌러서 꺼내요"],
      ["give", "손님을 눌러 건네요"],
      ["done", "잘했어요! 이제 진짜 장사예요"],
    ]);
  });

  it("손님이 자리를 떠난 뒤에도 done이다", () => {
    const t = wait(tapTutorialSeat(bake(5, 5), middle), BALANCE.extra.windowSec + 0.5);
    expect(t.shift.seats[middle]).toBeNull();
    expect(tutorialStep(t)).toBe("done");
  });

  it("속을 미리 고르면 choose를 건너뛴다", () => {
    const t = tap(chooseTutorialFilling(createTutorial(), "redbean"));
    expect(tutorialStep(t)).toBe("fill");
  });

  it("열리지 않은 속은 고를 수 없다", () => {
    const t = createTutorial();
    expect(chooseTutorialFilling(t, "custard")).toBe(t);
  });

  it("뒤집기는 딱 좋음부터 안내하고 타면 탔다고 알린다", () => {
    const { perfectFrom, perfectTo } = BALANCE.doneness;
    expect(tutorialStep(withMold("cookingFront", perfectFrom - 0.01, 0))).toBe("waitFront");
    expect(tutorialStep(withMold("cookingFront", perfectFrom, 0))).toBe("flip");
    expect(tutorialGuide(withMold("cookingFront", perfectTo, 0))).toBe(
      "까맣게 탔어요. 눌러서 뒤집어요",
    );
    expect(tutorialStep(withMold("cookingBack", 5, perfectTo))).toBe("takeOut");
    expect(tutorialGuide(withMold("cookingBack", 5, perfectTo))).toBe(
      "까맣게 탔어요. 눌러서 치워요",
    );
  });

  it("앞면이 탄 채로 뒤집으면 뒷면을 기다리지 않고 치우게 한다", () => {
    const t = withMold("cookingBack", BALANCE.doneness.perfectTo, 0);
    expect(tutorialStep(t)).toBe("takeOut");
    expect(tutorialGuide(t)).toBe("까맣게 탔어요. 눌러서 치워요");
    const removed = tap(wait(t, 0.5));
    expect(removed.failed).toEqual({ grade: "burnt", side: "front" });
    expect(tutorialStep(removed)).toBe("pour");
  });

  it("오래 기다려도 손님은 그대로이고 다른 손님이 오지 않는다", () => {
    const t = wait(createTutorial(), 60);
    expect(t.shift).toMatchObject({ misses: 0, over: false, arrivals: 1, queue: [] });
    expect(t.shift.seats.filter((c) => c !== null)).toHaveLength(1);
    expect(t.shift.seats[middle]!.patience).toBe(Infinity);
  });

  it("정해진 틀이 아닌 틀은 무시한다", () => {
    const t = createTutorial();
    t.shift.molds.forEach((_, i) => {
      if (i !== TUTORIAL_MOLD) expect(tapTutorialMold(t, i)).toBe(t);
    });
  });
});

describe("다시 굽기", () => {
  it.each([
    [1, 5, "front", "앞면이"],
    [5, 1, "back", "뒷면이"],
    [1, 1, "both", "양쪽이"],
  ] as const)("앞 %s초, 뒤 %s초는 덜 익어서 치우고 이유를 알려 준다", (front, back, side, word) => {
    const t = bake(front, back);
    expect(t.shift.tray).toEqual([]);
    expect(mold(t)).toEqual(createMold());
    expect(t.failed).toEqual({ grade: "under", side });
    expect(tutorialStep(t)).toBe("pour");
    expect(tutorialGuide(t)).toBe(
      `${word} 덜 익었어요. 조금 더 기다려요. 다시 반죽부터!`,
    );
  });

  it.each([
    [8, 5, "front"],
    [5, 8, "back"],
    [8, 8, "both"],
    [8, 1, "front"],
  ] as const)("앞 %s초, 뒤 %s초는 탄 면을 적는다", (front, back, side) => {
    const t = bake(front, back);
    expect(t.shift.tray).toEqual([]);
    expect(t.failed).toEqual({ grade: "burnt", side });
    expect(tutorialStep(t)).toBe("pour");
    expect(tutorialGuide(t)).toBe(
      "너무 오래 두면 타요. 노릇할 때 눌러요. 다시 반죽부터!",
    );
  });

  it("다시 반죽을 부으면 이유를 지운다", () => {
    const t = tap(bake(1, 5));
    expect(mold(t).phase).toBe("battered");
    expect(t.failed).toBeNull();
  });

  it("조금 이르게 구운 것은 그대로 건넨다", () => {
    const t = bake(3, 3);
    expect(t.failed).toBeNull();
    expect(tutorialStep(t)).toBe("give");
    expect(tutorialGuide(t)).toBe("조금 일렀지만 괜찮아요. 손님을 눌러 건네요");
    expect(tutorialStep(tapTutorialSeat(t, middle))).toBe("done");
  });

  it("딱 좋은 것이 함께 있으면 그것을 건네므로 일렀다고 하지 않는다", () => {
    let t = tap(wait(bake(3, 3), 0.5));
    t = tap(wait(t, 0.5));
    t = tap(wait(t, 5));
    t = tap(wait(t, 5));
    expect(t.shift.tray.map((b) => b.grade)).toEqual(["light", "perfect"]);
    expect(tutorialGuide(t)).toBe("손님을 눌러 건네요");
  });

  it("이르게 구운 뒤 하나 더 굽다 덜 익히면, 덜 익은 것만 치우고 남은 것을 건네게 한다", () => {
    let t = tap(wait(bake(3, 3), 0.5));
    t = tap(wait(t, 0.5));
    t = tap(wait(t, 1));
    t = tap(wait(t, 1));
    expect(t.shift.tray.map((b) => b.grade)).toEqual(["light"]);
    expect(tutorialStep(t)).toBe("give");
    expect(tutorialStep(tapTutorialSeat(t, middle))).toBe("done");
  });
});

describe("tutorialTarget", () => {
  const onMold = { kind: "mold", index: TUTORIAL_MOLD };

  it("지금 눌러야 할 곳을 가리킨다", () => {
    const start = createTutorial();
    expect(tutorialTarget(start)).toEqual(onMold);
    const poured = tap(start);
    expect(tutorialTarget(poured)).toEqual({ kind: "filling", index: 0 });
    expect(tutorialTarget(chooseTutorialFilling(poured, TUTORIAL_FILLING))).toEqual(onMold);
    expect(tutorialTarget(withMold("cookingFront", 5, 0))).toEqual(onMold);
    expect(tutorialTarget(withMold("cookingBack", 5, 5))).toEqual(onMold);
    expect(tutorialTarget(bake(5, 5))).toEqual({ kind: "seat", index: middle });
  });

  it("기다릴 때와 끝났을 때는 가리키지 않는다", () => {
    expect(tutorialTarget(withMold("cookingFront", 1, 0))).toBeNull();
    expect(tutorialTarget(withMold("cookingBack", 5, 1))).toBeNull();
    expect(tutorialTarget(tapTutorialSeat(bake(5, 5), middle))).toBeNull();
  });
});
