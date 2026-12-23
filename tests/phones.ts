import { VIEW_WIDTH, viewHeightFor } from "../src/scenes/view";

/** 배치를 확인할 화면 크기(CSS px) */
export const PHONES = [
  [360, 560],
  [360, 640],
  [360, 800],
  [390, 664],
  [390, 844],
  [430, 932],
] as const;

/** 화면 좌표의 높이와, 화면 좌표 1이 실제로 차지하는 CSS px */
export function phoneView(width: number, height: number): { viewHeight: number; scale: number } {
  const viewHeight = viewHeightFor(width, height);
  return { viewHeight, scale: Math.min(width / VIEW_WIDTH, height / viewHeight) };
}
