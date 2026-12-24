import { drawAlley } from "../art/alley";
import { artCanvas } from "../art/paper";
import { drawMorak, type MorakMood } from "../art/people";
import { drawHero, RECORD_LABEL } from "../art/posters";
import { BALANCE } from "../config/balance";
import type { RecordKey } from "../core/modes/score";
import type { BestRecord, RunResult, Settings } from "../storage/save";
import { buttonMaker, el, show, switchRow } from "./dom";

/** 종료 화면은 한창 누르는 중에 갑자기 뜰 수 있어 더 오래 막는다 */
const RESULT_GUARD_MS = 1000;

export const warmth = (amount: number): string => `${amount.toLocaleString("ko-KR")} 온기`;

const morakArt = (mood: MorakMood): HTMLCanvasElement =>
  artCanvas("morak", 96, 100, (ctx) => {
    ctx.translate(48, 58);
    drawMorak(ctx, 34, mood);
  });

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

/** 시작 화면의 수레가 서는 자리. 짧은 화면에서는 그림을 줄여 단추를 위로 올린다 */
const heroHeight = (): number => Math.round(Math.min(Math.max(window.innerHeight * 0.42, 210), 310));

export function showHome(p: {
  record: RecordKey;
  best: BestRecord;
  hardBest: BestRecord;
  hardUnlocked: boolean;
  wallet: number;
  onStart(): void;
  onHard(): void;
  onShop(): void;
  onNotebook(): void;
  onSettings(): void;
}): void {
  const height = heroHeight();
  const stats = el("dl", "stats");
  for (const [name, value] of [
    ["최고 기록", warmth(p.best.score)],
    ["최고 콤보", `${p.best.combo}`],
    ["지갑", warmth(p.wallet)],
  ] as const) {
    const cell = el("div", "stat");
    cell.append(el("dt", "", name), el("dd", "", value));
    stats.append(cell);
  }
  const hardLabel = p.hardUnlocked
    ? `하드 난이도 · 최고 ${warmth(p.hardBest.score)}`
    : `하드 난이도: 한 판에 ${warmth(BALANCE.hard.unlockScore)}를 벌면 열려요`;
  show(
    "home",
    "꼬리부터 한입",
    [artCanvas("hero", 328, height, (ctx) => drawHero(ctx, 328, height)), stats],
    [
      { label: RECORD_LABEL[p.record], kind: "primary", onPress: p.onStart },
      { label: hardLabel, kind: p.hardUnlocked ? "secondary" : "small", disabled: !p.hardUnlocked, onPress: p.onHard },
      { label: "장비 가게", kind: "tile", onPress: p.onShop },
      { label: "단골 수첩", kind: "tile", onPress: p.onNotebook },
      { label: "설정", kind: "tile", onPress: p.onSettings },
    ],
  );
  paintHomeBackground(height);
}

/** 골목은 화면 크기에 맞춰 그리고, 땅을 수레 바퀴에 맞춘다 */
function paintHomeBackground(hero: number): void {
  const screen = document.querySelector<HTMLElement>(".screen-home");
  const wheels = document.querySelector<HTMLElement>(".hero");
  if (!screen || !wheels) return;
  const [w, h] = [screen.clientWidth, screen.clientHeight];
  if (w === 0 || h === 0) return;
  const ground = wheels.getBoundingClientRect().top + hero - 17;
  const alley = artCanvas("home-alley", w, h, (ctx) => drawAlley(ctx, w, h, ground, { x: w * 0.86, y: 46, r: 20 }));
  screen.prepend(alley);
}

export function showSettings(p: {
  settings: Settings;
  /** 진동을 지원하지 않는 기기에서는 진동 설정을 숨긴다 */
  canVibrate: boolean;
  onChange(change: Partial<Settings>): void;
  onTutorial(): void;
  onClose(): void;
}): void {
  const make = buttonMaker();
  const { sound, vibration, largeText, relaxed } = p.settings;
  const { lives } = BALANCE.score.relaxed;
  show(
    "settings",
    "설정",
    [
      switchRow(make, "소리", "효과음과 배경음악", sound, (on) => p.onChange({ sound: on })),
      ...(p.canVibrate
        ? [switchRow(make, "진동", "생명을 잃거나 딱 좋게 꺼냈을 때", vibration, (on) => p.onChange({ vibration: on }))]
        : []),
      switchRow(make, "큰 글씨", null, largeText, (on) => p.onChange({ largeText: on })),
      switchRow(
        make,
        "여유 모드",
        `천천히 익고 손님이 오래 기다려요. 생명은 ${lives}개예요. 기록은 따로 남고, 하드에는 쓰이지 않아요`,
        relaxed,
        (on) => p.onChange({ relaxed: on }),
      ),
    ],
    [
      { label: "튜토리얼 다시 보기", kind: "secondary", onPress: p.onTutorial },
      { label: "처음으로", kind: "small", onPress: p.onClose },
    ],
    make,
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
    [morakArt("calm"), steps, el("p", "note", "나중에 추가하면 기록이 이어지지 않을 수 있어요")],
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
      morakArt("surprise"),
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

export function showPause(p: {
  sound: boolean;
  onSound(on: boolean): void;
  onResume(): void;
  onQuit(): void;
}): void {
  const make = buttonMaker();
  show(
    "pause",
    "잠깐 쉬는 중",
    [
      morakArt("calm"),
      el("p", "lead", "그만하면 지금까지 번 온기로 장사를 마쳐요"),
      switchRow(make, "소리", null, p.sound, p.onSound),
    ],
    [
      { label: "계속하기", kind: "primary", onPress: p.onResume },
      { label: "그만하기", kind: "secondary", onPress: p.onQuit },
    ],
    make,
  );
}

export function showResult(p: {
  record: RecordKey;
  run: RunResult;
  best: BestRecord;
  isNewBest: boolean;
  /** 이번 판으로 하드가 열렸는지 */
  hardOpened: boolean;
  /** 이번 판으로 추억 카드가 열린 단골의 이름 */
  newCards: readonly string[];
  wallet: number;
  saved: boolean;
  onShare(): void;
  onRetry(): void;
  onHome(): void;
}): void {
  const news = (text: string): HTMLElement => el("p", "note news", text);
  const body: HTMLElement[] = [
    morakArt(p.isNewBest ? "joy" : "calm"),
    ...(p.isNewBest ? [el("p", "new-best", "새 최고 기록!")] : []),
    el("p", "score", warmth(p.run.score)),
    table([
      ["이번 판 최고 콤보", `${p.run.combo}`],
      ["최고 기록", warmth(p.best.score)],
      ["지금까지 최고 콤보", `${p.best.combo}`],
      ["지갑", warmth(p.wallet)],
    ]),
    ...(p.hardOpened ? [news("하드 난이도가 열렸어요!")] : []),
    ...p.newCards.map((name) => news(`${name} 님의 추억 카드가 열렸어요. 단골 수첩에서 볼 수 있어요`)),
    ...(p.saved ? [] : [el("p", "note warning", "이번 기록을 저장하지 못했어요")]),
  ];
  show(
    "result",
    "오늘 장사 끝!",
    body,
    [
      { label: "다시 하기", kind: "primary", onPress: p.onRetry },
      {
        label: "결과 이미지 보내기",
        kind: "secondary",
        onPress: () => {
          p.onShare();
          return false;
        },
      },
      { label: "처음으로", kind: "small", onPress: p.onHome },
    ],
    buttonMaker(RESULT_GUARD_MS),
  );
}
