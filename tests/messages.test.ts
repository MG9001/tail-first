import { describe, expect, it } from "vitest";
import { ALLEY_REGULARS } from "../src/core/orders";
import {
  bannerFor,
  eventPopup,
  noteEvent,
  pickLane,
  NOTICE_SEC,
  tickNotices,
  unlockMessage,
  type Notice,
} from "../src/scenes/messages";

const DALLAE = { regular: ALLEY_REGULARS[0]!, order: { redbean: 1 } };
const FULL = "진열대가 가득 찼어요";
const unlock = (notices: readonly Notice[], filling: "sweetpotato" | "cheese") =>
  noteEvent(notices, { type: "unlocked", filling });

describe("unlockMessage", () => {
  it("이름과 익는 속도를 알려 준다", () => {
    expect(unlockMessage("sweetpotato")).toBe("고구마 등장! 천천히 익어요");
    expect(unlockMessage("mintchoco")).toBe("민트초코 등장! 천천히 익어요");
    expect(unlockMessage("cheese")).toBe("치즈 등장! 금방 익어요");
    expect(unlockMessage("secret")).toBe("비밀 속 등장! 팥처럼 익어요");
    expect(unlockMessage("secret", "김치")).toBe("김치 등장! 팥처럼 익어요");
    expect(unlockMessage("cheese", "김치")).toBe("치즈 등장! 금방 익어요");
  });
});

describe("잠깐 알림", () => {
  it("새 속이 둘 열리면 차례로 보여 준다", () => {
    let notices = unlock(unlock([], "sweetpotato"), "cheese");
    expect(bannerFor(notices, null, 0)?.text).toContain("고구마");
    notices = tickNotices(notices, NOTICE_SEC - 0.5);
    expect(bannerFor(notices, null, 0)?.text).toContain("고구마");
    notices = tickNotices(notices, 0.5);
    expect(bannerFor(notices, null, 0)?.text).toContain("치즈");
    notices = tickNotices(notices, NOTICE_SEC);
    expect(notices).toEqual([]);
  });

  it("단골의 한마디는 하던 알림 뒤에 보여 준다", () => {
    let notices = noteEvent(unlock([], "cheese"), { type: "regularLine", seat: 0, text: "안녕" });
    notices = tickNotices(notices, NOTICE_SEC);
    expect(bannerFor(notices, null, 0)).toEqual({ text: "“안녕”", filling: null });
  });

  it("진열대가 찬 것은 바로 알리고, 하던 알림은 그 뒤에 이어진다", () => {
    let notices = tickNotices(unlock([], "cheese"), 1);
    notices = noteEvent(notices, { type: "trayFull", mold: 0 });
    expect(bannerFor(notices, null, 0)).toEqual({ text: FULL, filling: null });
    notices = tickNotices(notices, NOTICE_SEC);
    expect(notices).toEqual([
      { text: unlockMessage("cheese"), filling: "cheese", left: NOTICE_SEC - 1 },
    ]);
  });

  it("진열대가 찼다는 알림은 여러 번 눌러도 쌓이지 않고 시간만 다시 센다", () => {
    let notices = noteEvent([], { type: "trayFull", mold: 0 });
    notices = noteEvent(tickNotices(notices, 1), { type: "trayFull", mold: 1 });
    expect(notices).toEqual([{ text: FULL, filling: null, left: NOTICE_SEC }]);
  });

  it("다른 일은 알림을 바꾸지 않는다", () => {
    const notices = unlock([], "cheese");
    expect(noteEvent(notices, { type: "left", seat: 0 })).toBe(notices);
  });
});

describe("bannerFor", () => {
  it("잠깐 알림, 단골 예고, 줄 순서로 하나만 고른다", () => {
    expect(bannerFor(unlock([], "cheese"), DALLAE, 2)?.filling).toBe("cheese");
    expect(bannerFor([], DALLAE, 2)).toEqual({
      text: "두부집 달래 님이 골목에 들어섰어요",
      filling: "redbean",
    });
    const birthday = { ...DALLAE, regular: { ...DALLAE.regular, birthday: true } };
    expect(bannerFor([], birthday, 0)?.text).toBe("오늘 생일인 두부집 달래 님이 골목에 들어섰어요");
    const other = { ...DALLAE, order: { custard: 1, cheese: 1 } };
    expect(bannerFor([], other, 0)?.filling).toBe("custard"); // 좋아하는 속이 안 열렸을 때
    expect(bannerFor([], null, 2)).toEqual({ text: "줄 2명", filling: null });
    expect(bannerFor([], null, 0)).toBeNull();
  });
});

describe("eventPopup", () => {
  it("번 온기와 잃은 생명을 그 자리에 띄운다", () => {
    expect(eventPopup({ type: "paid", seat: 1, amount: 16 })).toEqual({
      text: "+16",
      place: "seats",
      index: 1,
    });
    expect(eventPopup({ type: "left", seat: 2 })).toMatchObject({ text: "생명 -1", index: 2 });
    expect(eventPopup({ type: "disappointed", seat: 0 })?.text).toContain("생명 -1");
  });

  it("판정은 틀 위에 띄운다", () => {
    expect(eventPopup({ type: "baked", mold: 4, grade: "perfect" })).toEqual({
      text: "딱 좋음!",
      place: "molds",
      index: 4,
    });
  });

  it("단골 보너스를 받은 완성만 따로 알리고, 안내 줄에 나오는 일은 띄우지 않는다", () => {
    const completed = { type: "completed", seat: 0, combo: 1 } as const;
    expect(eventPopup({ ...completed, regularBonus: true })?.text).toBe("단골 보너스!");
    expect(eventPopup({ ...completed, regularBonus: false })).toBeNull();
    expect(eventPopup({ type: "trayFull", mold: 0 })).toBeNull();
    expect(eventPopup({ type: "over" })).toBeNull();
  });
});

describe("pickLane", () => {
  it("비어 있는 가장 아래 줄을 쓴다", () => {
    expect(pickLane([undefined, undefined, undefined])).toBe(0);
    expect(pickLane([1, undefined, undefined])).toBe(1);
    expect(pickLane([undefined, 2, 3])).toBe(0);
  });

  it("다 찼으면 가장 먼저 뜬 글의 줄을 쓴다", () => {
    expect(pickLane([4, 2, 3])).toBe(1);
    expect(pickLane([1, 2, 3])).toBe(0);
  });
});
