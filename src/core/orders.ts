import { BALANCE, type FillingId } from "../config/balance";
import { isBirthday, type Avatar, type Regular } from "./pack";

/** 0 이상 1 미만 */
export type Rng = () => number;
/** 종류별 남은 개수. 0개인 종류는 키를 두지 않는다 */
export type Order = Partial<Record<FillingId, number>>;
export type TraitId = "hasty" | "fickle" | "chatty";

/** 단골로 오는 손님. 골목 주민은 이름과 좋아하는 속만 있다 */
export interface Visitor {
  /** 수첩의 단골에게만 있다. 이름은 겹칠 수 있다 */
  readonly id?: string;
  readonly name: string;
  readonly favorite: FillingId;
  readonly avoid?: FillingId;
  readonly avatar?: Avatar;
  readonly lines?: readonly string[];
  /** 오늘이 생일인지 */
  readonly birthday?: boolean;
}

/** 수첩이 비었을 때 단골 역할을 하는 골목 주민 */
export const ALLEY_REGULARS: readonly Visitor[] = [
  { name: "두부집 달래", favorite: "redbean" },
  { name: "우산 장수 보슬", favorite: "custard" },
  { name: "빵모자 할아버지", favorite: "sweetpotato" },
  { name: "야간반 또각", favorite: "mintchoco" },
  { name: "고양이 집사 나비", favorite: "cheese" },
  { name: "등대지기 깜빡", favorite: "secret" },
];

/** 수첩의 단골을 오늘의 손님으로 바꾼다. 추억 카드 문구처럼 영업에 안 쓰는 것은 뺀다 */
export const toVisitors = (regulars: readonly Regular[], today: Date): Visitor[] =>
  regulars.map(({ birthday, memoryText: _, ...regular }) => ({
    ...regular,
    birthday: isBirthday(birthday, today),
  }));

/** items는 비어 있지 않아야 한다 */
const pickOne = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

export const orderKinds = (order: Order): FillingId[] => Object.keys(order) as FillingId[];

export const orderSize = (order: Order): number =>
  Object.values(order).reduce((sum, count) => sum + count, 0);

/** favorite이 열려 있으면 1개 이상 넣고 avoid는 넣지 않는다. 종류는 많아야 둘이고, 꼭 들어가는 속이 앞에 온다. */
export function createOrder(
  open: readonly FillingId[],
  max: number,
  rng: Rng,
  favorite?: FillingId,
  avoid?: FillingId,
): Order {
  const { orderMin, mixedChance } = BALANCE.customers;
  const size = orderMin + Math.floor(rng() * (max - orderMin + 1));
  const menu = open.filter((id) => id !== avoid);
  const first = favorite !== undefined && menu.includes(favorite) ? favorite : pickOne(menu, rng);
  const rest = menu.filter((id) => id !== first);
  if (size < 2 || rest.length === 0 || rng() >= mixedChance) return { [first]: size };
  const firstCount = 1 + Math.floor(rng() * (size - 1));
  return { [first]: firstCount, [pickOne(rest, rng)]: size - firstCount };
}

const visitorKey = ({ id, name }: Visitor): string => id ?? name;

/**
 * 한 번씩 다 온 뒤에 다시 돌고, 돌 때마다 생일인 단골이 먼저다.
 * 수첩(book)이 비었으면 좋아하는 속이 열린 골목 주민이 온다.
 */
export function pickRegular(
  book: readonly Visitor[],
  open: readonly FillingId[],
  seen: readonly string[],
  rng: Rng,
): { regular: Visitor; seen: string[] } {
  const eligible = book.length > 0 ? book : ALLEY_REGULARS.filter((r) => open.includes(r.favorite));
  const unseen = eligible.filter((r) => !seen.includes(visitorKey(r)));
  const startOver = unseen.length === 0;
  const candidates = startOver ? eligible : unseen;
  const birthdays = candidates.filter((r) => r.birthday);
  const regular = pickOne(birthdays.length > 0 ? birthdays : candidates, rng);
  return { regular, seen: [...(startOver ? [] : seen), visitorKey(regular)] };
}

export function pickTrait(open: readonly TraitId[], chance: number, rng: Rng): TraitId | null {
  if (open.length === 0 || rng() >= chance) return null;
  return pickOne(open, rng);
}

/** 한 종류를 주문에 없는 열린 속으로 개수째 바꾼다. 바꿀 속이 없으면 null */
export function changeOrder(order: Order, open: readonly FillingId[], rng: Rng): Order | null {
  const fresh = open.filter((id) => order[id] === undefined);
  if (fresh.length === 0) return null;
  const from = pickOne(orderKinds(order), rng);
  const { [from]: count, ...kept } = order;
  return { ...kept, [pickOne(fresh, rng)]: count };
}
