import { describe, expect, it } from "vitest";
import {
  createPack,
  isBirthday,
  mergePacks,
  newId,
  parsePack,
  parseRegular,
  putRegular,
  readPack,
  removeRegular,
  type Regular,
  type RegularPack,
} from "../src/core/pack";
import { exportPack, PACK_FILE_BYTES, readPackFile } from "../src/storage/packFile";

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const regular = (n: number, more: Partial<Regular> = {}): Regular => ({
  id: id(n),
  name: `손님${n}`,
  avatar: { hair: 1, glasses: 0, hat: 0, scarf: 1 },
  favorite: "redbean",
  lines: [],
  ...more,
});

const pack = (regulars: readonly Regular[], secretFillingName?: string): RegularPack => ({
  ...createPack(),
  ...(secretFillingName === undefined ? {} : { secretFillingName }),
  regulars,
});

const people = (from: number, count: number): Regular[] =>
  Array.from({ length: count }, (_, i) => regular(from + i));

const reasonOf = (result: { ok: boolean; reason?: string }): string => {
  expect(result.ok).toBe(false);
  return result.reason!;
};

describe("parseRegular", () => {
  it("모든 항목이 있는 단골을 그대로 읽는다", () => {
    const full = regular(1, {
      avoid: "cheese",
      lines: ["하나", "둘", "셋"],
      birthday: "02-29",
      memoryText: "가".repeat(100),
    });
    expect(parseRegular(full)).toEqual({ ok: true, value: full });
  });

  it("앞뒤 빈칸과 줄바꿈을 정리하고, 빈 한마디와 빈 추억 문구는 버린다", () => {
    const raw = { ...regular(1), name: "  큰\n손님 ", lines: [" ", "안녕 "], memoryText: " " };
    expect(parseRegular(raw)).toEqual({
      ok: true,
      value: { ...regular(1), name: "큰 손님", lines: ["안녕"] },
    });
  });

  it("글자 수는 보이는 글자로 센다", () => {
    expect(parseRegular({ ...regular(1), name: "🐟".repeat(10) }).ok).toBe(true);
    // 자모가 나뉜 한글도 한 글자다
    expect(parseRegular({ ...regular(1), name: "붕어빵붕어빵붕어빵붕".normalize("NFD") })).toMatchObject({
      ok: true,
      value: { name: "붕어빵붕어빵붕어빵붕" },
    });
  });

  it("모르는 항목은 버린다", () => {
    const result = parseRegular({ ...regular(1), phone: "비밀" });
    expect(result).toEqual({ ok: true, value: regular(1) });
  });

  it.each([
    ["객체 아님", null, "단골"],
    ["id", { ...regular(1), id: "1" }, "번호"],
    ["빈 이름", { ...regular(1), name: "  " }, "이름"],
    ["긴 이름", { ...regular(1), name: "가".repeat(11) }, "이름"],
    ["이름이 숫자", { ...regular(1), name: 3 }, "이름"],
    ["얼굴 없음", { ...regular(1), avatar: undefined }, "얼굴"],
    ["얼굴 번호 넘침", { ...regular(1), avatar: { hair: 99, glasses: 0, hat: 0, scarf: 0 } }, "얼굴"],
    ["얼굴 소수", { ...regular(1), avatar: { hair: 0.5, glasses: 0, hat: 0, scarf: 0 } }, "얼굴"],
    ["없는 속", { ...regular(1), favorite: "pizza" }, "좋아하는 속"],
    ["안 먹는 속이 같음", { ...regular(1), avoid: "redbean" }, "안 먹는 속"],
    ["없는 안 먹는 속", { ...regular(1), avoid: "pizza" }, "안 먹는 속"],
    ["한마디 넷", { ...regular(1), lines: ["1", "2", "3", "4"] }, "한마디"],
    ["긴 한마디", { ...regular(1), lines: ["가".repeat(31)] }, "한마디"],
    ["한마디가 배열 아님", { ...regular(1), lines: "안녕" }, "한마디"],
    ["없는 날", { ...regular(1), birthday: "02-30" }, "생일"],
    ["없는 달", { ...regular(1), birthday: "13-01" }, "생일"],
    ["연도 있음", { ...regular(1), birthday: "2000-01-01" }, "생일"],
    ["긴 추억 문구", { ...regular(1), memoryText: "가".repeat(101) }, "추억"],
  ])("%s: 이유를 알려 준다", (_, raw, word) => {
    expect(reasonOf(parseRegular(raw))).toContain(word);
  });
});

describe("parsePack", () => {
  it("12명까지 읽고 비밀 속 이름은 선택이다", () => {
    const twelve = pack(people(1, 12), "김치");
    expect(parsePack(twelve)).toEqual({ ok: true, value: twelve });
    expect(parsePack(pack([]))).toEqual({ ok: true, value: pack([]) });
  });

  it.each([
    ["객체 아님", [], "단골 수첩 파일"],
    ["다른 형식", { ...pack([]), format: "other" }, "단골 수첩 파일"],
    ["새 버전", { ...pack([]), version: 2 }, "버전"],
    ["목록 없음", { ...pack([]), regulars: {} }, "단골 목록"],
    ["13명", pack(people(1, 13)), "12명"],
    ["긴 비밀 속 이름", pack([], "가".repeat(11)), "비밀 속"],
    ["같은 번호 둘", pack([regular(1), regular(1)]), "두 번"],
    ["대소문자만 다른 번호", pack([
      regular(1, { id: "abcdefab-0000-4000-8000-000000000001" }),
      regular(2, { id: "ABCDEFAB-0000-4000-8000-000000000001" }),
    ]), "두 번"],
  ])("%s: 이유를 알려 준다", (_, raw, word) => {
    expect(reasonOf(parsePack(raw))).toContain(word);
  });

  it("몇 번째 단골이 틀렸는지 알려 준다", () => {
    const raw = { ...pack([]), regulars: [regular(1), { ...regular(2), name: "" }] };
    expect(reasonOf(parsePack(raw))).toMatch(/^2번째 단골.*이름/);
  });
});

describe("readPack", () => {
  it("저장한 적이 없으면 빈 수첩", () => {
    expect(readPack(undefined)).toEqual(createPack());
  });

  it("한 명이 깨졌으면 그 사람만 뺀다", () => {
    const raw = { ...pack([], "김치"), regulars: [regular(1), { id: "깨짐" }, regular(2)] };
    expect(readPack(raw)).toEqual(pack([regular(1), regular(2)], "김치"));
  });

  it("비밀 속 이름만 깨졌으면 이름만 뺀다", () => {
    expect(readPack({ ...pack([regular(1)]), secretFillingName: 3 })).toEqual(pack([regular(1)]));
  });
});

describe("수첩 고치기", () => {
  it("새 단골은 뒤에 넣고, 있는 단골은 제자리에서 바꾼다", () => {
    const added = putRegular(pack([regular(1), regular(2)]), regular(3));
    expect(added).toEqual({ ok: true, value: pack([regular(1), regular(2), regular(3)]) });
    const changed = regular(1, { name: "바뀜" });
    expect(putRegular(pack([regular(1), regular(2)]), changed)).toEqual({
      ok: true,
      value: pack([changed, regular(2)]),
    });
  });

  it("12명이면 더 넣지 못하지만 고칠 수는 있다", () => {
    const full = pack(people(1, 12));
    expect(reasonOf(putRegular(full, regular(13)))).toContain("12명");
    expect(putRegular(full, regular(12, { name: "바뀜" })).ok).toBe(true);
  });

  it("지운다", () => {
    expect(removeRegular(pack([regular(1), regular(2)], "김치"), id(1))).toEqual(
      pack([regular(2)], "김치"),
    );
  });
});

describe("mergePacks", () => {
  it("같은 번호는 새 파일의 내용으로 덮고 나머지는 뒤에 붙인다", () => {
    const newer = regular(2, { name: "새 이름" });
    expect(mergePacks(pack([regular(1), regular(2)]), pack([regular(3), newer]))).toEqual({
      ok: true,
      value: pack([regular(1), newer, regular(3)]),
    });
  });

  it("비밀 속 이름은 내 것이 먼저이고, 없으면 새 파일의 것이다", () => {
    expect(mergePacks(pack([], "내 것"), pack([], "새 것"))).toMatchObject({
      value: { secretFillingName: "내 것" },
    });
    expect(mergePacks(pack([]), pack([], "새 것"))).toMatchObject({
      value: { secretFillingName: "새 것" },
    });
  });

  it("합쳐서 12명까지 되고, 넘으면 적용하지 않는다", () => {
    expect(mergePacks(pack(people(1, 10)), pack(people(9, 4))).ok).toBe(true);
    expect(reasonOf(mergePacks(pack(people(1, 10)), pack(people(9, 5))))).toContain("13명");
  });
});

describe("isBirthday", () => {
  const on = (year: number, month: number, day: number) => new Date(year, month - 1, day, 23, 59);

  it("휴대폰의 월과 일이 같은 날이다", () => {
    expect(isBirthday("12-24", on(2026, 12, 24))).toBe(true);
    expect(isBirthday("12-24", on(2026, 12, 25))).toBe(false);
    expect(isBirthday(undefined, on(2026, 12, 24))).toBe(false);
  });

  it("02-29는 평년에 02-28, 윤년에 02-29다", () => {
    expect(isBirthday("02-29", on(2027, 2, 28))).toBe(true);
    expect(isBirthday("02-29", on(2028, 2, 28))).toBe(false);
    expect(isBirthday("02-29", on(2028, 2, 29))).toBe(true);
    expect(isBirthday("02-28", on(2027, 2, 28))).toBe(true);
    expect(isBirthday("02-29", on(2100, 2, 28))).toBe(true); // 100년마다 평년
  });
});

describe("newId", () => {
  it("검사를 통과하는 UUID 4판을 만든다", () => {
    const made = newId(new Uint8Array(16).fill(255));
    expect(made).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(parseRegular(regular(1, { id: made })).ok).toBe(true);
  });
});

describe("수첩 파일", () => {
  it("내보낸 파일을 다시 읽으면 같다", async () => {
    const mine = pack([regular(1, { lines: ["<b>굵게</b>"], birthday: "01-02" })], "김치");
    const file = exportPack(mine, new Date(2026, 0, 5));
    expect(file.name).toBe("단골수첩-20260105.json");
    expect(await readPackFile(file)).toEqual({ ok: true, value: mine });
  });

  it("가장 큰 수첩도 100KB를 넘지 않는다", () => {
    const biggest = people(1, 12).map((r) => ({
      ...r,
      name: "👨".repeat(10),
      lines: Array.from({ length: 3 }, () => "👨".repeat(30)),
      memoryText: "👨".repeat(100),
    }));
    expect(exportPack(pack(biggest), new Date()).size).toBeLessThan(PACK_FILE_BYTES);
  });

  it("100KB를 넘으면 읽지 않고, JSON이 아니거나 읽다 실패해도 이유를 알려 준다", async () => {
    const big = new File([" ".repeat(PACK_FILE_BYTES + 1)], "a.json");
    expect(reasonOf(await readPackFile(big))).toContain("100KB");
    expect(reasonOf(await readPackFile(new File(["안녕"], "a.json")))).toContain("단골 수첩 파일");
    const broken = { size: 1, text: () => Promise.reject(new Error("막힘")) };
    expect(reasonOf(await readPackFile(broken))).toContain("읽지 못했어요");
  });
});
