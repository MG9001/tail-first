import type { RecordKey } from "../core/modes/score";
import { drawAlley, drawAwning, drawCart, drawLogo } from "./alley";
import { box, clay, word, type Ctx } from "./clay";
import { COLOR, css } from "./palette";

export const RECORD_LABEL: Record<RecordKey, string> = {
  normal: "오늘의 장사",
  relaxed: "오늘의 장사 (여유 모드)",
  hard: "하드 난이도",
};

/** 수레 바퀴가 닿는 땅은 그림의 끝에서 이만큼 위다 */
export const HERO_GROUND = 12;

/** 시작 화면 위쪽의 게임 이름과 수레. 바탕은 비어 있다 */
export function drawHero(ctx: Ctx, w: number, h: number): void {
  const cart = Math.min(h * 0.29, w * 0.31);
  const room = h - HERO_GROUND - cart * 1.9;
  drawLogo(ctx, w / 2, room * 0.5 + 2, Math.min(w * 0.67, room * 1.66));
  drawCart(ctx, w / 2, h - HERO_GROUND, cart, "joy");
}

export const RESULT_SIZE = { w: 1080, h: 1350 } as const;

export interface ResultPoster {
  readonly score: number;
  readonly combo: number;
  readonly record: RecordKey;
  readonly isNewBest: boolean;
}

/** 공유할 결과 이미지. 단골의 이름, 얼굴, 한마디는 받지도 그리지도 않는다 */
export function drawResultPoster(ctx: Ctx, { score, combo, record, isNewBest }: ResultPoster): void {
  ctx.save();
  // 360 x 450 좌표로 그린다
  ctx.scale(3, 3);
  const [w, h] = [360, 450];
  drawAlley(ctx, w, h, 286, { x: 324, y: 34, r: 15 });
  drawLogo(ctx, w / 2 - 4, 63, 196);
  drawCart(ctx, w / 2, 304, 90, "joy");
  clay(ctx, COLOR.cream, box(26, 318, 308, 118, 20), { lift: 5, depth: 5 });
  drawAwning(ctx, 40, 316, 280, 15, 14);
  const text = (value: string, y: number, size: number, color: number): void => word(ctx, value, w / 2, y, size, css(color), 280);
  text(isNewBest ? `${RECORD_LABEL[record]} · 새 최고 기록!` : RECORD_LABEL[record], 348, 15, 0xc4502a);
  text(`${score.toLocaleString("ko-KR")} 온기`, 381, 40, COLOR.ink);
  text(`최고 콤보 ${combo}`, 415, 17, COLOR.ink);
  ctx.restore();
}
