import type { RunResult } from "../storage/save";

/** 영업 중에 연달아 누르던 손가락이 방금 뜬 화면의 단추를 누르지 않게 한다 */
const OPEN_GUARD_MS = 400;
/** 종료 화면은 한창 누르는 중에 갑자기 뜰 수 있어 더 오래 막는다 */
const RESULT_GUARD_MS = 1000;

type ButtonKind = "primary" | "secondary" | "small";

interface ScreenButton {
  label: string;
  kind: ButtonKind;
  onPress(): void;
}

const root = (): HTMLElement => {
  const element = document.getElementById("ui");
  if (!element) throw new Error("#ui 요소가 없습니다.");
  return element;
};

function el(tag: string, className: string, text = ""): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const warmth = (amount: number): string => `${amount.toLocaleString("ko-KR")} 온기`;

/** 이름과 값을 한 줄씩 보여 주는 표 */
function table(rows: readonly (readonly [string, string])[]): HTMLElement {
  const list = el("dl", "records");
  for (const [name, value] of rows) {
    const line = el("div", "record");
    line.append(el("dt", "", name), el("dd", "", value));
    list.append(line);
  }
  return list;
}

/** 앞의 화면을 지우고 띄운다. 단추는 화면마다 한 번만 듣는다. */
function show(
  name: string,
  title: string,
  body: HTMLElement[],
  buttons: ScreenButton[],
  guardMs = OPEN_GUARD_MS,
): void {
  const screen = el("section", `screen screen-${name}`);
  screen.setAttribute("aria-label", title);
  const shownAt = performance.now();
  let used = false;

  const actions = el("div", "actions");
  for (const { label, kind, onPress } of buttons) {
    const button = el("button", `button button-${kind}`, label) as HTMLButtonElement;
    button.type = "button";
    // click은 손을 뗀 뒤에 오므로, 화면이 사라져도 같은 터치가 캔버스에 닿지 않는다
    button.addEventListener("click", () => {
      if (used || performance.now() - shownAt < guardMs) return;
      used = true;
      onPress();
    });
    actions.append(button);
  }
  const card = el("div", "card");
  card.append(el("h1", "title", title), ...body, actions);
  screen.append(card);
  root().replaceChildren(screen);
}

export function hideScreen(): void {
  root().replaceChildren();
}

export function showHome(p: {
  best: RunResult;
  wallet: number;
  onStart(): void;
  onTutorial(): void;
}): void {
  show(
    "home",
    "꼬리부터 한입",
    [
      el("p", "lead", "겨울밤에만 열리는 달무리 골목의 붕어빵 수레"),
      table([
        ["최고 기록", warmth(p.best.score)],
        ["최고 콤보", `${p.best.combo}`],
        ["지갑", warmth(p.wallet)],
      ]),
    ],
    [
      { label: "오늘의 장사", kind: "primary", onPress: p.onStart },
      { label: "튜토리얼 다시 보기", kind: "small", onPress: p.onTutorial },
    ],
  );
}

export function showInstallGuide(p: { onContinue(): void }): void {
  const steps = el("ol", "steps");
  for (const step of ["공유 단추를 눌러요", "“홈 화면에 추가”를 골라요", "새로 생긴 아이콘으로 열어요"]) {
    steps.append(el("li", "", step));
  }
  show(
    "install",
    "홈 화면에 먼저 추가해 주세요",
    [steps, el("p", "note", "나중에 추가하면 기록이 이어지지 않을 수 있어요")],
    [{ label: "여기서 그냥 하기", kind: "secondary", onPress: p.onContinue }],
  );
}

export function showPause(p: { onResume(): void; onQuit(): void }): void {
  show(
    "pause",
    "잠깐 쉬는 중",
    [el("p", "lead", "그만하면 지금까지 번 온기로 장사를 마쳐요")],
    [
      { label: "계속하기", kind: "primary", onPress: p.onResume },
      { label: "그만하기", kind: "secondary", onPress: p.onQuit },
    ],
  );
}

export function showResult(p: {
  run: RunResult;
  best: RunResult;
  isNewBest: boolean;
  wallet: number;
  saved: boolean;
  onRetry(): void;
  onHome(): void;
}): void {
  const body = [
    el("p", "score", warmth(p.run.score)),
    table([
      ["이번 판 최고 콤보", `${p.run.combo}`],
      ["최고 기록", warmth(p.best.score)],
      ["지금까지 최고 콤보", `${p.best.combo}`],
      ["지갑", warmth(p.wallet)],
    ]),
  ];
  if (p.isNewBest) body.unshift(el("p", "new-best", "새 최고 기록!"));
  if (!p.saved) body.push(el("p", "note warning", "이번 기록을 저장하지 못했어요"));
  show(
    "result",
    "오늘 장사 끝!",
    body,
    [
      { label: "다시 하기", kind: "primary", onPress: p.onRetry },
      { label: "처음으로", kind: "small", onPress: p.onHome },
    ],
    RESULT_GUARD_MS,
  );
}
