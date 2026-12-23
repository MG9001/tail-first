import { BALANCE } from "../config/balance";

/** 화면 좌표는 폭 390을 기준으로 쓰고, 세로는 기기 비율에 맞춘다. */
export const VIEW_WIDTH = 390;
const MIN_HEIGHT = 600;
const MAX_HEIGHT = 900;

export function viewHeightFor(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 844;
  return Math.round(Math.min(Math.max((VIEW_WIDTH * height) / width, MIN_HEIGHT), MAX_HEIGHT));
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const contains = (r: Rect, x: number, y: number): boolean =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

export interface TrialMode {
  label: string;
  columns: number;
  rows: number;
  heatRate: number;
  tray: number;
}

export const MODES: readonly TrialMode[] = [
  {
    label: "6칸",
    columns: BALANCE.mold.columns,
    rows: BALANCE.mold.rows,
    heatRate: 1,
    tray: BALANCE.tray.initial,
  },
  ...BALANCE.trialHardHeatRates.map((heatRate) => ({
    label: `${BALANCE.hard.mold.columns * BALANCE.hard.mold.rows}칸 ${heatRate}배`,
    columns: BALANCE.hard.mold.columns,
    rows: BALANCE.hard.mold.rows,
    heatRate,
    tray: BALANCE.hard.tray,
  })),
];

export interface Layout {
  modes: Rect[];
  hintY: number;
  molds: Rect[];
  tray: Rect;
  traySlots: Rect[];
  fillings: Rect[];
  clear: Rect;
}

const MARGIN = 10;
const GAP = 8;

/** area를 같은 폭으로 나눈 한 줄 */
export function row(count: number, area: Rect, gap = GAP): Rect[] {
  const w = (area.w - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => ({ x: area.x + i * (w + gap), y: area.y, w, h: area.h }));
}

export function createLayout(height: number, mode: TrialMode, fillingCount: number): Layout {
  const w = VIEW_WIDTH - MARGIN * 2;
  const bottom = row(fillingCount, { x: MARGIN, y: height - 72, w, h: 62 });
  const trayRows = 2;
  const trayColumns = mode.tray / trayRows;
  const clear: Rect = { x: MARGIN + w - 58, y: height - 80 - 78, w: 58, h: 78 };
  const tray: Rect = { x: MARGIN, y: clear.y, w: w - clear.w - GAP, h: clear.h };

  // 위쪽 100px은 2단계에서 손님이 설 자리로 비워 둔다. 지금은 모드 단추와 안내를 둔다.
  const top = 108;
  const areaHeight = tray.y - GAP - top;
  const cellHeight = Math.min((areaHeight - GAP * (mode.rows - 1)) / mode.rows, 170);
  const used = cellHeight * mode.rows + GAP * (mode.rows - 1);
  const startY = top + (areaHeight - used) / 2;

  return {
    modes: row(MODES.length, { x: MARGIN, y: 6, w, h: 53 }),
    hintY: 80,
    molds: Array.from({ length: mode.rows }, (_, r) =>
      row(mode.columns, { x: MARGIN, y: startY + r * (cellHeight + GAP), w, h: cellHeight }),
    ).flat(),
    tray,
    traySlots: Array.from({ length: mode.tray }, (_, i) => {
      const slotW = (tray.w - 8) / trayColumns;
      const slotH = (tray.h - 8) / trayRows;
      return {
        x: tray.x + 4 + (i % trayColumns) * slotW,
        y: tray.y + 4 + Math.floor(i / trayColumns) * slotH,
        w: slotW,
        h: slotH,
      };
    }),
    fillings: bottom,
    clear,
  };
}
