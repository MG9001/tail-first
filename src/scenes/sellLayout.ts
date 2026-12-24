import type { FillingId } from "../config/balance";
import { WORST_FIRST, type Bun } from "../core/baking";
import { VIEW_WIDTH, row, type Rect } from "./view";

export interface SellLayout {
  lives: Rect;
  score: Rect;
  /** 튜토리얼에서는 건너뛰기 단추로 쓴다 */
  pause: Rect;
  seats: Rect[];
  banner: Rect;
  molds: Rect[];
  trayLabel: Rect;
  tray: Rect[];
  trash: Rect;
  fillings: Rect[];
}

/** 폭 360px에서 48px이 되려면 화면 좌표로 52.03 이상이어야 한다. */
const MIN_TAP = 52.5;
const MARGIN = 4;
const GAP = 6;
/** 여섯 칸과 버리기 통이 한 줄에 들어가도록 진열대만 더 좁힌다. */
const TRAY_GAP = 2;
const TRASH_GAP = 4;

const LIVES_WIDTH = 118;
const PAUSE_WIDTH = 72;
const BANNER_HEIGHT = 34;
const LABEL_HEIGHT = 18;
const MOLD_MAX_HEIGHT = 170;

/** 이보다 긴 화면에서는 남는 높이를 손님, 진열대, 속재료에도 조금씩 나눈다. */
const BASE_HEIGHT = 600;

export function createSellLayout(
  height: number,
  size: { columns: number; rows: number; seats: number; fillings: number },
): SellLayout {
  const w = VIEW_WIDTH - MARGIN * 2;
  const spare = Math.max(height - BASE_HEIGHT, 0);
  const seatHeight = 120 + spare * 0.42;
  const trayHeight = MIN_TAP + spare * 0.08;
  const fillingHeight = MIN_TAP + spare * 0.13;

  const seatsY = MARGIN + MIN_TAP + GAP;
  const banner: Rect = { x: MARGIN, y: seatsY + seatHeight + MARGIN, w, h: BANNER_HEIGHT };

  const fillingsY = height - MARGIN - fillingHeight;
  const trayY = fillingsY - GAP - trayHeight;
  const trayLabel: Rect = { x: MARGIN, y: trayY - 2 - LABEL_HEIGHT, w, h: LABEL_HEIGHT };

  const moldTop = banner.y + banner.h + MARGIN;
  const moldArea = trayLabel.y - 2 - moldTop;
  const moldHeight = Math.min((moldArea - GAP * (size.rows - 1)) / size.rows, MOLD_MAX_HEIGHT);
  const moldsHeight = moldHeight * size.rows + GAP * (size.rows - 1);
  const moldsY = moldTop + (moldArea - moldsHeight) / 2;

  const trash: Rect = { x: MARGIN + w - MIN_TAP, y: trayY, w: MIN_TAP, h: trayHeight };
  const pause: Rect = { x: MARGIN + w - PAUSE_WIDTH, y: MARGIN, w: PAUSE_WIDTH, h: MIN_TAP };
  const lives: Rect = { x: MARGIN, y: MARGIN, w: LIVES_WIDTH, h: MIN_TAP };
  const scoreX = lives.x + lives.w + GAP;

  return {
    lives,
    score: { x: scoreX, y: MARGIN, w: pause.x - GAP - scoreX, h: MIN_TAP },
    pause,
    seats: row(size.seats, { x: MARGIN, y: seatsY, w, h: seatHeight }, GAP),
    banner,
    molds: Array.from({ length: size.rows }, (_, r) =>
      row(size.columns, { x: MARGIN, y: moldsY + r * (moldHeight + GAP), w, h: moldHeight }, GAP),
    ).flat(),
    trayLabel,
    tray: row(
      size.fillings,
      { x: MARGIN, y: trayY, w: trash.x - TRASH_GAP - MARGIN, h: trayHeight },
      TRAY_GAP,
    ),
    trash,
    fillings: row(size.fillings, { x: MARGIN, y: fillingsY, w, h: fillingHeight }, GAP),
  };
}

export interface TrayStack {
  readonly filling: FillingId;
  readonly count: number;
  readonly worst: Bun["grade"];
  /** 판정이 섞였는지 */
  readonly mixed: boolean;
}

/** 진열대를 열린 속 순서로 묶는다. 없는 속은 null */
export function stackTray(tray: readonly Bun[], open: readonly FillingId[]): (TrayStack | null)[] {
  return open.map((filling) => {
    const grades = tray.filter((bun) => bun.filling === filling).map((bun) => bun.grade);
    const [worst] = [...grades].sort((a, b) => WORST_FIRST.indexOf(a) - WORST_FIRST.indexOf(b));
    if (worst === undefined) return null;
    return { filling, count: grades.length, worst, mixed: grades.some((grade) => grade !== worst) };
  });
}
