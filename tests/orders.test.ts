import { describe, expect, it } from "vitest";
import {
  ALLEY_REGULARS,
  changeOrder,
  createOrder,
  orderKinds,
  orderSize,
  pickRegular,
  pickTrait,
  toVisitors,
  type Order,
  type Visitor,
} from "../src/core/orders";
import type { FillingId } from "../src/config/balance";
import type { Regular } from "../src/core/pack";
import { seeded, sequence } from "./rng";

const OPEN: FillingId[] = ["redbean", "custard", "sweetpotato"];

const many = (n: number, open: readonly FillingId[], favorite?: FillingId): Order[] => {
  const rng = seeded(7);
  return Array.from({ length: n }, () => createOrder(open, 3, rng, favorite));
};

describe("orderSize / orderKinds", () => {
  it("개수 합계와 종류를 돌려준다", () => {
    const order: Order = { redbean: 2, custard: 1 };
    expect(orderSize(order)).toBe(3);
    expect(orderKinds(order)).toEqual(["redbean", "custard"]);
  });
});

describe("createOrder", () => {
  const orders = many(4000, OPEN);

  it("1개부터 최대 개수까지 같은 확률이다", () => {
    for (const size of [1, 2, 3]) {
      const share = orders.filter((o) => orderSize(o) === size).length / orders.length;
      expect(Math.abs(share - 1 / 3)).toBeLessThan(0.05);
    }
  });

  it("2개 이상의 절반은 두 종류를 섞고, 종류마다 1개 이상이다", () => {
    const big = orders.filter((o) => orderSize(o) >= 2);
    const mixed = big.filter((o) => orderKinds(o).length === 2);
    expect(Math.abs(mixed.length / big.length - 0.5)).toBeLessThan(0.05);
    for (const order of orders) {
      expect(orderKinds(order).length).toBeLessThanOrEqual(2);
      for (const kind of orderKinds(order)) {
        expect(OPEN).toContain(kind);
        expect(order[kind]).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("속마다 같은 확률로 고른다", () => {
    const singles = orders.filter((o) => orderKinds(o).length === 1);
    const seconds = many(4000, OPEN, "custard").flatMap((o) =>
      orderKinds(o).filter((kind) => kind !== "custard"),
    );
    for (const kind of OPEN) {
      const share = singles.filter((o) => o[kind] !== undefined).length / singles.length;
      expect(Math.abs(share - 1 / 3)).toBeLessThan(0.05);
    }
    const second = seconds.filter((kind) => kind === "redbean").length / seconds.length;
    expect(Math.abs(second - 0.5)).toBeLessThan(0.05);
  });

  it("3개를 섞으면 먼저 고른 속이 1개일 때와 2개일 때가 반반이다", () => {
    const mixed = many(4000, OPEN, "custard").filter(
      (o) => orderSize(o) === 3 && orderKinds(o).length === 2,
    );
    expect(mixed.length).toBeGreaterThan(500);
    const one = mixed.filter((o) => o.custard === 1).length;
    expect(Math.abs(one / mixed.length - 0.5)).toBeLessThan(0.07);
  });

  it("열린 속이 하나면 늘 한 종류다", () => {
    for (const order of many(500, ["redbean"])) expect(orderKinds(order)).toEqual(["redbean"]);
  });

  it("좋아하는 속을 1개 이상 넣는다", () => {
    for (const order of many(1000, OPEN, "custard")) {
      expect(order.custard).toBeGreaterThanOrEqual(1);
    }
  });

  it("좋아하는 속이 안 열렸으면 열린 것 중에서 고른다", () => {
    for (const order of many(500, OPEN, "cheese")) {
      expect(orderSize(order)).toBeGreaterThanOrEqual(1);
      for (const kind of orderKinds(order)) expect(OPEN).toContain(kind);
    }
  });
});

describe("pickRegular", () => {
  it("좋아하는 속이 열린 주민이 한 번씩 다 온 뒤에 다시 돈다", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = seeded(seed);
      let seen: string[] = [];
      const names = Array.from({ length: 4 }, () => {
        const picked = pickRegular([], ["redbean", "custard"], seen, rng);
        seen = picked.seen;
        return picked.regular.name;
      });
      expect(new Set(names.slice(0, 2))).toEqual(new Set(["두부집 달래", "우산 장수 보슬"]));
      expect(new Set(names.slice(2))).toEqual(new Set(["두부집 달래", "우산 장수 보슬"]));
    }
  });

  it("주민은 여섯 명이다", () => {
    expect(ALLEY_REGULARS.map((r) => r.favorite)).toEqual([
      "redbean",
      "custard",
      "sweetpotato",
      "mintchoco",
      "cheese",
      "secret",
    ]);
  });
});

describe("pickTrait", () => {
  it("열린 성격이 없으면 null", () => {
    expect(pickTrait([], 1, sequence(0, 0))).toBeNull();
  });

  it("확률 안에 들면 열린 성격을 고른다", () => {
    expect(pickTrait(["hasty"], 0.2, sequence(0.19, 0))).toBe("hasty");
    expect(pickTrait(["hasty"], 0.2, sequence(0.2))).toBeNull();
  });
});

describe("changeOrder", () => {
  it("한 종류를 주문에 없는 열린 속으로 개수째 바꾼다", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const order: Order = { redbean: 2, custard: 1 };
      const next = changeOrder(order, ["redbean", "custard", "cheese"], seeded(seed));
      expect(next).not.toBeNull();
      expect(orderSize(next!)).toBe(3);
      expect(orderKinds(next!)).toHaveLength(2);
      expect(next!.cheese).toBeDefined();
      const kept = (["redbean", "custard"] as const).filter((k) => next![k] !== undefined);
      expect(kept).toHaveLength(1);
      expect(next![kept[0]!]).toBe(order[kept[0]!]);
      expect(order).toEqual({ redbean: 2, custard: 1 });
    }
  });

  it("바꿀 속이 없으면 null", () => {
    expect(changeOrder({ redbean: 1, custard: 1 }, ["redbean", "custard"], seeded(1))).toBeNull();
  });
});

describe("안 먹는 속", () => {
  it("주문에 넣지 않는다", () => {
    const rng = seeded(7);
    for (let i = 0; i < 1000; i++) {
      const kinds = orderKinds(createOrder(OPEN, 3, rng, "sweetpotato", "custard"));
      expect(kinds).toContain("sweetpotato");
      expect(kinds).not.toContain("custard");
    }
  });

  it("좋아하는 속이 안 열렸을 때도 넣지 않는다", () => {
    const rng = seeded(7);
    for (let i = 0; i < 500; i++) {
      expect(orderKinds(createOrder(["redbean", "custard"], 3, rng, "cheese", "redbean"))).toEqual([
        "custard",
      ]);
    }
  });
});

describe("수첩의 단골", () => {
  const person = (id: string, more: Partial<Visitor> = {}): Visitor => ({
    id,
    name: "이름이 같은 손님",
    favorite: "secret",
    ...more,
  });
  /** count번 오는 동안의 번호 */
  function visits(book: readonly Visitor[], count: number, seed: number): (string | undefined)[] {
    const rng = seeded(seed);
    let seen: string[] = [];
    return Array.from({ length: count }, () => {
      const picked = pickRegular(book, ["redbean", "custard"], seen, rng);
      seen = picked.seen;
      return picked.regular.id;
    });
  }

  it("좋아하는 속이 안 열렸어도 수첩의 단골이 한 번씩 다 온 뒤에 다시 돈다", () => {
    const book = ["a", "b", "c"].map((id) => person(id));
    const firsts = new Set<string | undefined>();
    for (let seed = 1; seed <= 50; seed++) {
      const ids = visits(book, 6, seed);
      expect(new Set(ids.slice(0, 3))).toEqual(new Set(["a", "b", "c"]));
      expect(new Set(ids.slice(3))).toEqual(new Set(["a", "b", "c"]));
      firsts.add(ids[0]);
    }
    expect(firsts.size).toBe(3);
  });

  it("생일 단골이 가장 먼저이고, 둘이면 둘 다 먼저다. 다시 돌 때도 그렇다", () => {
    const book = [person("a"), person("b", { birthday: true }), person("c"), person("d", { birthday: true })];
    for (let seed = 1; seed <= 50; seed++) {
      const ids = visits(book, 8, seed);
      expect(new Set(ids.slice(0, 2))).toEqual(new Set(["b", "d"]));
      expect(new Set(ids.slice(4, 6))).toEqual(new Set(["b", "d"]));
    }
  });

  it("한 명이면 매번 그 사람이다", () => {
    expect(visits([person("a")], 4, 1)).toEqual(["a", "a", "a", "a"]);
  });
});

describe("toVisitors", () => {
  it("영업에 필요한 것만 넘기고 오늘 생일인지 적는다", () => {
    const regular: Regular = {
      id: "a",
      name: "손님",
      avatar: { hair: 1, glasses: 0, hat: 0, scarf: 1 },
      favorite: "redbean",
      avoid: "cheese",
      lines: ["안녕"],
      birthday: "12-24",
      memoryText: "비밀",
    };
    const { birthday: _, memoryText: __, ...kept } = regular;
    expect(toVisitors([regular], new Date(2026, 11, 24))).toEqual([{ ...kept, birthday: true }]);
    expect(toVisitors([regular], new Date(2026, 11, 25))).toEqual([{ ...kept, birthday: false }]);
  });
});
