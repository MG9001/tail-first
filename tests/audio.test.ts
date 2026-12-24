import { describe, expect, it } from "vitest";
import { eventBuzz, eventSound } from "../src/audio/cues";
import { chordAt, frequency, MELODY } from "../src/audio/music";

describe("소리 고르기", () => {
  it("콤보가 이어지거나 단골 보너스를 받으면 완성 소리가 달라진다", () => {
    const completed = (combo: number, regularBonus = false) =>
      eventSound({ type: "completed", seat: 0, combo, regularBonus });
    expect([completed(2), completed(3), completed(0, true)]).toEqual(["complete", "combo", "combo"]);
  });

  it("생명을 잃으면 소리와 진동이 함께 난다", () => {
    for (const type of ["left", "disappointed"] as const) {
      expect(eventSound({ type, seat: 0 })).toBe("lose");
      expect(eventBuzz({ type, seat: 0 })).not.toBeNull();
    }
  });

  it("값을 받는 소리는 건네는 소리와 겹치지 않게 내지 않는다", () => {
    expect(eventSound({ type: "paid", seat: 0, amount: 10 })).toBeNull();
  });
});

describe("배경음악", () => {
  it("마디가 여덟 칸으로 딱 떨어지고 화음과 함께 끝까지 돈다", () => {
    expect(MELODY.length % 64).toBe(16);
    expect(MELODY.length % 8).toBe(0);
    for (let step = 0; step < MELODY.length; step++) expect(chordAt(step)).toHaveLength(3);
    expect(frequency(69)).toBe(440);
  });
});
