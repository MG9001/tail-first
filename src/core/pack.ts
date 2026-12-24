import { BALANCE, type FillingId } from "../config/balance";

/** GAME_SPEC.md 6장의 단골 수첩 형식과 길이 제한 */
export const PACK_LIMITS = {
  regulars: 12,
  name: 10,
  lines: 3,
  line: 30,
  memoryText: 100,
  secretName: 10,
} as const;

/** 얼굴의 부분마다 고를 수 있는 모양. 저장되는 것은 번호라서 순서를 바꾸지 않는다 */
export const AVATAR_PARTS = {
  hair: { label: "머리", options: ["없음", "짧은 머리", "단발", "긴 머리", "파마", "흰 파마"] },
  glasses: { label: "안경", options: ["없음", "동그란 안경", "네모난 안경"] },
  hat: { label: "모자", options: ["없음", "털모자", "챙 모자", "빵모자"] },
  scarf: { label: "목도리", options: ["없음", "주황", "초록", "줄무늬"] },
} as const;

export type AvatarPart = keyof typeof AVATAR_PARTS;
export type Avatar = Readonly<Record<AvatarPart, number>>;

export const AVATAR_PART_IDS = Object.keys(AVATAR_PARTS) as AvatarPart[];

export interface Regular {
  readonly id: string;
  readonly name: string;
  readonly avatar: Avatar;
  readonly favorite: FillingId;
  readonly avoid?: FillingId;
  readonly lines: readonly string[];
  /** "MM-DD" */
  readonly birthday?: string;
  readonly memoryText?: string;
}

export interface RegularPack {
  readonly format: "tail-first-pack";
  readonly version: 1;
  readonly secretFillingName?: string;
  readonly regulars: readonly Regular[];
}

/** reason은 그대로 화면에 보일 문장이다 */
export type Checked<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: string };

const good = <T>(value: T): Checked<T> => ({ ok: true, value });
const bad = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

export const createPack = (): RegularPack => ({
  format: "tail-first-pack",
  version: 1,
  regulars: [],
});

type Fields = Readonly<Record<string, unknown>>;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** 자모가 나뉜 한글을 합치고, 줄바꿈과 겹친 빈칸을 한 칸으로 줄인다 */
const tidy = (text: string): string => text.normalize("NFC").replace(/\s+/g, " ").trim();

/** 이모지도 하나로 센다 */
const lengthOf = (text: string): number => [...text].length;

/** 비워도 되는 글. 비었으면 undefined, 글이 아니거나 길면 null */
function optionalText(value: unknown, max: number): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const text = tidy(value);
  if (lengthOf(text) > max) return null;
  return text === "" ? undefined : text;
}

const isFilling = (value: unknown): value is FillingId =>
  BALANCE.fillings.some(({ id }) => id === value);

function readAvatar(value: unknown): Avatar | null {
  if (!isFields(value)) return null;
  const { hair, glasses, hat, scarf } = value;
  const avatar = { hair, glasses, hat, scarf };
  const valid = AVATAR_PART_IDS.every((part) => {
    const index = avatar[part];
    return Number.isInteger(index) && AVATAR_PARTS[part].options[index as number] !== undefined;
  });
  return valid ? (avatar as Avatar) : null;
}

/** 달마다의 날 수. 02-29도 받는다 */
export const daysInMonth = (month: number): number => new Date(2000, month, 0).getDate();

function isMonthDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{2}-\d{2}$/.test(value)) return false;
  const [month, day] = value.split("-").map(Number) as [number, number];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(month);
}

/** 단골 한 명을 검사한다. 모르는 항목은 버린다 */
export function parseRegular(raw: unknown): Checked<Regular> {
  if (!isFields(raw)) return bad("단골 정보가 아니에요");
  const { id, favorite, avoid, birthday } = raw;
  if (typeof id !== "string" || !UUID.test(id)) return bad("단골 번호가 올바르지 않아요");

  const name = optionalText(raw.name, PACK_LIMITS.name);
  if (!name) return bad(`이름은 1자부터 ${PACK_LIMITS.name}자까지 적어 주세요`);
  const avatar = readAvatar(raw.avatar);
  if (avatar === null) return bad("얼굴 모양이 올바르지 않아요");
  if (!isFilling(favorite)) return bad("좋아하는 속을 골라 주세요");
  if (avoid !== undefined && !isFilling(avoid)) return bad("안 먹는 속이 올바르지 않아요");
  if (avoid === favorite) return bad("안 먹는 속은 좋아하는 속과 달라야 해요");

  const tooLong = `한마디는 ${PACK_LIMITS.lines}개까지, 하나에 ${PACK_LIMITS.line}자까지예요`;
  if (!Array.isArray(raw.lines) || raw.lines.length > PACK_LIMITS.lines) return bad(tooLong);
  const lines: string[] = [];
  for (const line of raw.lines as unknown[]) {
    const text = line === undefined ? null : optionalText(line, PACK_LIMITS.line);
    if (text === null) return bad(tooLong);
    if (text !== undefined) lines.push(text);
  }

  if (birthday !== undefined && !isMonthDay(birthday)) return bad("생일에 없는 날짜예요");
  const memoryText = optionalText(raw.memoryText, PACK_LIMITS.memoryText);
  if (memoryText === null) return bad(`추억 카드 문구는 ${PACK_LIMITS.memoryText}자까지예요`);

  return good({
    id: id.toLowerCase(),
    name,
    avatar,
    favorite,
    ...(avoid === undefined ? {} : { avoid }),
    lines,
    ...(birthday === undefined ? {} : { birthday }),
    ...(memoryText === undefined ? {} : { memoryText }),
  });
}

/** 비었으면 이름을 지운다 */
export function putSecretName(pack: RegularPack, value: unknown): Checked<RegularPack> {
  const secretFillingName = optionalText(value, PACK_LIMITS.secretName);
  if (secretFillingName === null) return bad(`비밀 속 이름은 ${PACK_LIMITS.secretName}자까지예요`);
  const { secretFillingName: _, ...rest } = pack;
  return good(secretFillingName === undefined ? rest : { ...rest, secretFillingName });
}

const NOT_A_PACK = "단골 수첩 파일이 아니에요";
const tooMany = (count: number): string =>
  `단골은 ${PACK_LIMITS.regulars}명까지예요. 모두 ${count}명이라 넣을 수 없어요`;

/** 파일의 내용을 검사한다. 하나라도 틀리면 이유를 돌려준다 */
export function parsePack(raw: unknown): Checked<RegularPack> {
  if (!isFields(raw) || raw.format !== "tail-first-pack") return bad(NOT_A_PACK);
  if (raw.version !== 1) return bad("이 게임이 모르는 버전의 수첩 파일이에요");
  if (!Array.isArray(raw.regulars)) return bad("파일에 단골 목록이 없어요");
  if (raw.regulars.length > PACK_LIMITS.regulars) return bad(tooMany(raw.regulars.length));

  const regulars: Regular[] = [];
  for (const [i, item] of (raw.regulars as unknown[]).entries()) {
    const result = parseRegular(item);
    if (!result.ok) return bad(`${i + 1}번째 단골: ${result.reason}`);
    if (regulars.some(({ id }) => id === result.value.id)) {
      return bad(`${i + 1}번째 단골이 파일에 두 번 들어 있어요`);
    }
    regulars.push(result.value);
  }
  return putSecretName({ ...createPack(), regulars }, raw.secretFillingName);
}

export function parsePackText(text: string): Checked<RegularPack> {
  try {
    return parsePack(JSON.parse(text));
  } catch {
    return bad(NOT_A_PACK);
  }
}

/** 이 기기에 저장된 수첩을 읽는다. 파일과 달리 깨진 것만 빼고 나머지를 살린다 */
export function readPack(raw: unknown): RegularPack {
  if (!isFields(raw) || !Array.isArray(raw.regulars)) return createPack();
  let pack = createPack();
  for (const item of raw.regulars as unknown[]) {
    const regular = parseRegular(item);
    const next = regular.ok ? putRegular(pack, regular.value) : regular;
    if (next.ok) pack = next.value;
  }
  const named = putSecretName(pack, raw.secretFillingName);
  return named.ok ? named.value : pack;
}

/** 같은 번호가 있으면 제자리에서 바꾸고, 없으면 뒤에 넣는다 */
export function putRegular(pack: RegularPack, regular: Regular): Checked<RegularPack> {
  return putAll(pack, [regular]);
}

function putAll(pack: RegularPack, incoming: readonly Regular[]): Checked<RegularPack> {
  // Map은 있던 번호의 자리를 지킨다
  const byId = new Map(pack.regulars.map((r) => [r.id, r]));
  for (const regular of incoming) byId.set(regular.id, regular);
  if (byId.size > PACK_LIMITS.regulars) return bad(tooMany(byId.size));
  return good({ ...pack, regulars: [...byId.values()] });
}

export const removeRegular = (pack: RegularPack, id: string): RegularPack => ({
  ...pack,
  regulars: pack.regulars.filter((r) => r.id !== id),
});

/** 같은 번호는 새 수첩의 내용으로 덮고, 비밀 속 이름은 내 것을 먼저 쓴다 */
export function mergePacks(mine: RegularPack, incoming: RegularPack): Checked<RegularPack> {
  const merged = putAll(mine, incoming.regulars);
  if (!merged.ok) return merged;
  return putSecretName(merged.value, mine.secretFillingName ?? incoming.secretFillingName);
}

/** 02-29는 평년에 02-28로 본다 */
export function isBirthday(birthday: string | undefined, today: Date): boolean {
  if (birthday === undefined) return false;
  const leapYear = new Date(today.getFullYear(), 2, 0).getDate() === 29;
  const [month, day] = (birthday === "02-29" && !leapYear ? "02-28" : birthday).split("-");
  return Number(month) === today.getMonth() + 1 && Number(day) === today.getDate();
}

/** 무작위 16바이트로 UUID 4판을 만든다. crypto.randomUUID는 http 주소에서 쓸 수 없다 */
export function newId(random: Uint8Array): string {
  const bytes = Array.from(random);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function fillingName(id: FillingId, secretName?: string): string {
  if (id === "secret" && secretName !== undefined) return secretName;
  return BALANCE.fillings.find((f) => f.id === id)!.name;
}
