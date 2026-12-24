import type { RunResult } from "../storage/save";
import { buttonMaker, el, show } from "./dom";

/** 종료 화면은 한창 누르는 중에 갑자기 뜰 수 있어 더 오래 막는다 */
const RESULT_GUARD_MS = 1000;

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

export function showHome(p: {
  best: RunResult;
  wallet: number;
  onStart(): void;
  onNotebook(): void;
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
      { label: "단골 수첩", kind: "secondary", onPress: p.onNotebook },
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

/** 단톡방 같은 앱 안의 브라우저로 열었을 때. onOpen이 없으면 메뉴에서 직접 열게 안내한다. */
export function showBrowserGuide(p: { onOpen: (() => void) | null; onContinue(): void }): void {
  const { onOpen } = p;
  show(
    "browser",
    "기본 브라우저로 열어 주세요",
    [
      el("p", "lead", "지금은 다른 앱 안에서 열려 있어요. 여기서는 기록이 사라지거나 수첩 파일을 못 읽을 수 있어요"),
      ...(onOpen === null
        ? [el("p", "note", "이 앱의 메뉴(⋯ 또는 ⋮)에서 “다른 브라우저로 열기”를 골라요")]
        : []),
    ],
    [
      ...(onOpen === null
        ? []
        : [
            {
              label: "기본 브라우저로 열기",
              kind: "primary" as const,
              onPress: () => {
                onOpen();
                return false as const;
              },
            },
          ]),
      { label: "여기서 그냥 하기", kind: "secondary", onPress: p.onContinue },
    ],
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
  const body: HTMLElement[] = [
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
    buttonMaker(RESULT_GUARD_MS),
  );
}
