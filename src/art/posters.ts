import type { RecordKey } from "../core/modes/score";
import { drawAlley, drawCart, drawLogo } from "./alley";
import { COLOR, css } from "./palette";
import { box, FONT, paper, type Ctx } from "./paper";

export const RECORD_LABEL: Record<RecordKey, string> = {
  normal: "오늘의 장사",
  relaxed: "오늘의 장사 (여유 모드)",
  hard: "하드 난이도",
};

/** 시작 화면 위쪽의 게임 이름과 수레. 땅은 높이 h의 끝에 있다. 바탕은 비어 있다 */
export function drawHero(ctx: Ctx, w: number, h: number): void {
  drawLogo(ctx, w / 2, h * 0.24, Math.min(w * 0.72, h * 0.82));
  drawCart(ctx, w / 2, h - 7, h * 0.265, "joy");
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
  drawAlley(ctx, w, h, 262, { x: 306, y: 52, r: 20 });
  drawLogo(ctx, w / 2 - 12, 66, 210);
  drawCart(ctx, w / 2, 282, 78, "joy");
  paper(ctx, COLOR.cream, box(28, 300, 304, 124, 14), 1, { lift: 4, edge: 1.4 });
  const text = (value: string, y: number, size: number, color: number): void => {
    ctx.fillStyle = css(color);
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, w / 2, y, 280);
  };
  text(isNewBest ? `${RECORD_LABEL[record]} · 새 최고 기록!` : RECORD_LABEL[record], 322, 14, COLOR.brown);
  text(`${score.toLocaleString("ko-KR")} 온기`, 360, 42, COLOR.ironDark);
  text(`최고 콤보 ${combo}`, 400, 17, COLOR.ironDark);
  ctx.restore();
}
