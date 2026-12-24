import { BALANCE, type FillingId } from "../config/balance";
import {
  AVATAR_PART_IDS,
  AVATAR_PARTS,
  daysInMonth,
  fillingName,
  PACK_LIMITS,
  type Avatar,
  type Regular,
  type RegularPack,
} from "../core/pack";
import { avatarArt } from "./avatar";
import { buttonMaker, el, show } from "./dom";

const warning = (text: string): HTMLElement => {
  const note = el("p", "note warning", text);
  note.setAttribute("role", "alert");
  return note;
};

const birthdayText = (birthday: string): string => {
  const [month, day] = birthday.split("-").map(Number);
  return `${month}월 ${day}일`;
};

export interface NotebookView {
  pack: RegularPack;
  /** 저장 실패, 틀린 파일 같은 알릴 일 */
  message: string | null;
  /** 이 단골에게 지금까지 준 딱 좋은 붕어빵 수 */
  perfectOf(id: string): number;
  onCard(regular: Regular): void;
  onAdd(): void;
  onEdit(regular: Regular): void;
  onSecretName(): void;
  onExport(): void;
  onFile(file: File): void;
  onClose(): void;
}

export function showNotebook(p: NotebookView): void {
  const { regulars, secretFillingName } = p.pack;
  const make = buttonMaker();
  const body: HTMLElement[] = [];
  if (p.message !== null) body.push(warning(p.message));
  body.push(el("p", "lead", `단골 ${regulars.length}/${PACK_LIMITS.regulars}명`));

  if (regulars.length === 0) {
    body.push(el("p", "note", "가족이나 친구를 등록하면 손님으로 찾아와요. 비어 있으면 골목 주민이 와요"));
  } else {
    const list = el("ul", "regulars");
    for (const regular of regulars) {
      const row = make("regular", "", () => p.onEdit(regular));
      const text = el("span", "regular-text");
      const likes = `${fillingName(regular.favorite, secretFillingName)} 좋아함`;
      const birthday = regular.birthday ? ` · ${birthdayText(regular.birthday)}` : "";
      text.append(el("strong", "", regular.name), el("span", "", `${likes}${birthday}`));
      const count = p.perfectOf(regular.id);
      const goal = BALANCE.memoryCardPerfectCount;
      if (count < goal) text.append(el("span", "", `추억 카드까지 딱 좋은 붕어빵 ${count}/${goal}`));
      row.append(avatarArt(regular.avatar), text);
      const item = el("li", "");
      item.append(row);
      if (count >= goal) item.append(make("button button-card", "추억 카드 보기", () => p.onCard(regular)));
      list.append(item);
    }
    body.push(list);
  }

  // accept를 걸면 단톡방에서 받은 파일을 고를 수 없는 휴대폰이 있어, 고른 뒤에 내용을 검사한다
  const picker = el("input", "picker");
  picker.type = "file";
  picker.tabIndex = -1;
  picker.setAttribute("aria-hidden", "true");
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    if (file) p.onFile(file);
  });
  body.push(picker);

  const full = regulars.length >= PACK_LIMITS.regulars;
  const empty = regulars.length === 0 && secretFillingName === undefined;
  show(
    "notebook",
    "단골 수첩",
    body,
    [
      ...(full ? [] : [{ label: "단골 등록하기", kind: "primary" as const, onPress: p.onAdd }]),
      {
        label: `비밀 속 이름: ${secretFillingName ?? "안 정함"}`,
        kind: "secondary",
        onPress: p.onSecretName,
      },
      ...(empty
        ? []
        : [
            {
              label: "파일로 내보내기",
              kind: "secondary" as const,
              onPress: () => {
                p.onExport();
                return false as const;
              },
            },
          ]),
      {
        label: "파일 불러오기",
        kind: "secondary",
        onPress: () => {
          picker.click();
          return false;
        },
      },
      { label: "처음으로", kind: "small", onPress: p.onClose },
    ],
    make,
  );
}

/** 이름표가 붙은 입력 칸 */
function field(label: string, input: HTMLElement, ...more: HTMLElement[]): HTMLElement {
  const wrap = el("label", "field");
  const row = el("span", "field-row");
  row.append(input, ...more);
  wrap.append(el("span", "field-label", label), row);
  return wrap;
}

function textInput(value: string): HTMLInputElement {
  const input = el("input", "input");
  input.type = "text";
  input.value = value;
  input.autocomplete = "off";
  return input;
}

function select(options: readonly (readonly [string, string])[], value: string): HTMLSelectElement {
  const input = el("select", "input");
  for (const [id, label] of options) {
    const option = el("option", "", label);
    option.value = id;
    input.append(option);
  }
  input.value = value;
  return input;
}

/** 오류를 보일 자리. 처음에는 비어 있다 */
function errorLine(): { element: HTMLElement; tell(reason: string): void } {
  const element = warning("");
  element.hidden = true;
  return {
    element,
    tell(reason) {
      element.textContent = reason;
      element.hidden = false;
      element.scrollIntoView({ block: "center" });
    },
  };
}

/** 저장을 눌렀을 때 틀린 곳이 있으면 이유를, 없으면 null을 돌려준다 */
type Submit<T> = (value: T) => string | null;

export interface EditView {
  id: string;
  /** 새로 등록하면 null */
  regular: Regular | null;
  secretName: string | undefined;
  onSave: Submit<unknown>;
  onCancel(): void;
  onDelete(): void;
}

const NEW_AVATAR: Avatar = { hair: 1, glasses: 0, hat: 0, scarf: 1 };

export function showEditRegular(p: EditView): void {
  const { regular } = p;
  const make = buttonMaker();
  let avatar = regular?.avatar ?? NEW_AVATAR;

  const face = el("div", "face");
  const drawFace = (): void => face.replaceChildren(avatarArt(avatar));
  drawFace();
  const parts = el("div", "parts");
  for (const part of AVATAR_PART_IDS) {
    const { label, options } = AVATAR_PARTS[part];
    const text = (): string => `${label}: ${options[avatar[part]]}`;
    const button = make("button button-secondary part", text(), () => {
      avatar = { ...avatar, [part]: (avatar[part] + 1) % options.length };
      button.textContent = text();
      drawFace();
      return false;
    });
    parts.append(button);
  }

  const fillings = BALANCE.fillings.map(({ id }) => [id, fillingName(id, p.secretName)] as const);
  const name = textInput(regular?.name ?? "");
  const favorite = select(fillings, regular?.favorite ?? ("redbean" satisfies FillingId));
  const avoid = select([["", "없음"], ...fillings], regular?.avoid ?? "");

  const [savedMonth, savedDay] = (regular?.birthday ?? "").split("-");
  const month = select(
    [["", "안 적음"], ...numbers(12, "월")],
    savedMonth ?? "",
  );
  const day = el("select", "input");
  const fillDays = (value: string): void => {
    const count = month.value === "" ? 0 : daysInMonth(Number(month.value));
    const options = select(numbers(count, "일"), value);
    day.replaceChildren(...options.children);
    day.value = Number(value) <= count ? value : "01";
    day.disabled = count === 0;
  };
  fillDays(savedDay ?? "01");
  month.setAttribute("aria-label", "생일의 달");
  day.setAttribute("aria-label", "생일의 날");
  month.addEventListener("change", () => fillDays(day.value || "01"));

  const lines = Array.from({ length: PACK_LIMITS.lines }, (_, i) => {
    const input = textInput(regular?.lines[i] ?? "");
    input.setAttribute("aria-label", `한마디 ${i + 1}`);
    return input;
  });
  const lineFields = el("div", "field");
  lineFields.append(
    el("span", "field-label", `한마디 (${PACK_LIMITS.lines}개까지, 각 ${PACK_LIMITS.line}자까지, 안 적어도 돼요)`),
    ...lines,
  );
  const memory = el("textarea", "input");
  memory.rows = 3;
  memory.value = regular?.memoryText ?? "";

  const error = errorLine();
  show(
    "edit",
    regular === null ? "단골 등록" : "단골 고치기",
    [
      el("p", "note", "등록해도 되는지 본인에게 먼저 물어보세요. 적은 내용은 이 기기에만 남아요"),
      face,
      parts,
      field(`이름이나 별명 (${PACK_LIMITS.name}자까지)`, name),
      field("좋아하는 속", favorite),
      field("안 먹는 속", avoid),
      field("생일 (안 적어도 돼요)", month, day),
      lineFields,
      field(`추억 카드 문구 (${PACK_LIMITS.memoryText}자까지, 딱 좋은 붕어빵 ${BALANCE.memoryCardPerfectCount}개를 주면 보여요)`, memory),
      error.element,
    ],
    [
      {
        label: "저장",
        kind: "primary",
        onPress: () => {
          const reason = p.onSave({
            id: p.id,
            name: name.value,
            avatar,
            favorite: favorite.value,
            ...(avoid.value === "" ? {} : { avoid: avoid.value }),
            lines: lines.map((input) => input.value),
            ...(month.value === "" ? {} : { birthday: `${month.value}-${day.value}` }),
            memoryText: memory.value,
          });
          if (reason === null) return;
          error.tell(reason);
          return false;
        },
      },
      { label: "취소", kind: "secondary", onPress: p.onCancel },
      ...(regular === null
        ? []
        : [{ label: "이 단골 지우기", kind: "small" as const, onPress: p.onDelete }]),
    ],
    make,
  );
}

/** "01"부터 count까지의 목록 */
const numbers = (count: number, unit: string): (readonly [string, string])[] =>
  Array.from({ length: count }, (_, i) => [`${i + 1}`.padStart(2, "0"), `${i + 1}${unit}`]);

export function showMemoryCard(p: { regular: Regular; perfects: number; onClose(): void }): void {
  const { name, avatar, memoryText } = p.regular;
  const card = el("div", "memory");
  card.append(
    avatarArt(avatar, "happy"),
    el("p", "memory-name", name),
    el("p", "memory-text", memoryText ?? "추운 밤마다 찾아와 줘서 고마워요"),
    el("p", "memory-count", `함께한 딱 좋은 붕어빵 ${p.perfects.toLocaleString("ko-KR")}개`),
  );
  show("memory", "추억 카드", [card], [{ label: "수첩으로", kind: "secondary", onPress: p.onClose }]);
}

export function showDeleteRegular(p: { name: string; onDelete(): void; onCancel(): void }): void {
  show(
    "delete",
    "단골을 지울까요?",
    [el("p", "lead", `${p.name} 님의 정보와 기록이 사라지고 되돌릴 수 없어요`)],
    [
      { label: "그대로 두기", kind: "primary", onPress: p.onCancel },
      { label: "지우기", kind: "secondary", onPress: p.onDelete },
    ],
  );
}

export function showSecretName(p: { name: string; onSave: Submit<string>; onCancel(): void }): void {
  const input = textInput(p.name);
  const error = errorLine();
  show(
    "secret",
    "비밀 속 이름",
    [
      el("p", "note", "가장 늦게 열리는 여섯 번째 속의 이름을 정해요. 비워 두면 “비밀 속”이에요"),
      field(`이름 (${PACK_LIMITS.secretName}자까지)`, input),
      error.element,
    ],
    [
      {
        label: "저장",
        kind: "primary",
        onPress: () => {
          const reason = p.onSave(input.value);
          if (reason === null) return;
          error.tell(reason);
          return false;
        },
      },
      { label: "취소", kind: "secondary", onPress: p.onCancel },
    ],
  );
}

export function showImport(p: {
  mine: RegularPack;
  incoming: RegularPack;
  onMerge(): void;
  onReplace(): void;
  onCancel(): void;
}): void {
  const { mine, incoming } = p;
  const names = incoming.regulars.map(({ name }) => name).join(", ");
  const count = mine.regulars.length;
  show(
    "import",
    "수첩을 불러올까요?",
    [
      el("p", "lead", `파일에 단골 ${incoming.regulars.length}명이 있어요`),
      ...(names === "" ? [] : [el("p", "note names", names)]),
      el("p", "note", "합치기: 지금 수첩에 더해요. 같은 단골은 파일의 내용으로 바뀌어요"),
      el(
        "p",
        "note",
        `바꾸기: ${count === 0 ? "" : `지금 있는 단골 ${count}명을 지우고 `}파일의 수첩만 남겨요`,
      ),
    ],
    [
      { label: "합치기", kind: "primary", onPress: p.onMerge },
      { label: "바꾸기", kind: "secondary", onPress: p.onReplace },
      { label: "취소", kind: "small", onPress: p.onCancel },
    ],
  );
}
