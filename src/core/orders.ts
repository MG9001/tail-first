import { BALANCE, type FillingId } from "../config/balance";

/** 0 이상 1 미만 */
export type Rng = () => number;
/** 종류별 남은 개수. 0개인 종류는 키를 두지 않는다 */
export type Order = Partial<Record<FillingId, number>>;
export type TraitId = "hasty" | "fickle" | "chatty";

export interface AlleyRegular {
  readonly name: string;
  readonly favorite: FillingId;
}

/** 수첩이 비었을 때 단골 역할을 하는 골목 주민 */
export const ALLEY_REGULARS: readonly AlleyRegular[] = [
  { name: "두부집 달래", favorite: "redbean" },
  { name: "우산 장수 보슬", favorite: "custard" },
  { name: "빵모자 할아버지", favorite: "sweetpotato" },
  { name: "야간반 또각", favorite: "mintchoco" },
  { name: "고양이 집사 나비", favorite: "cheese" },
  { name: "등대지기 깜빡", favorite: "secret" },
];

/** items는 비어 있지 않아야 한다 */
const pickOne = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

export const orderKinds = (order: Order): FillingId[] => Object.keys(order) as FillingId[];

export const orderSize = (order: Order): number =>
  Object.values(order).reduce((sum, count) => sum + count, 0);

/** favorite이 열려 있으면 1개 이상 넣는다. 종류는 많아야 둘이다. */
export function createOrder(
  open: readonly FillingId[],
  max: number,
  rng: Rng,
  favorite?: FillingId,
): Order {
  const { orderMin, mixedChance } = BALANCE.customers;
  const size = orderMin + Math.floor(rng() * (max - orderMin + 1));
  const first = favorite !== undefined && open.includes(favorite) ? favorite : pickOne(open, rng);
  const rest = open.filter((id) => id !== first);
  if (size < 2 || rest.length === 0 || rng() >= mixedChance) return { [first]: size };
  const firstCount = 1 + Math.floor(rng() * (size - 1));
  return { [first]: firstCount, [pickOne(rest, rng)]: size - firstCount };
}

/** 좋아하는 속이 열린 주민이 한 번씩 다 온 뒤에 다시 돈다. */
export function pickRegular(
  open: readonly FillingId[],
  seen: readonly string[],
  rng: Rng,
): { regular: AlleyRegular; seen: string[] } {
  const eligible = ALLEY_REGULARS.filter((r) => open.includes(r.favorite));
  const unseen = eligible.filter((r) => !seen.includes(r.name));
  const startOver = unseen.length === 0;
  const regular = pickOne(startOver ? eligible : unseen, rng);
  return { regular, seen: startOver ? [regular.name] : [...seen, regular.name] };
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
