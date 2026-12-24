import type { Avatar } from "../core/pack";
import { artCanvas } from "../art/paper";
import { drawPerson, REGULAR_CLOTHES, type Mood } from "../art/people";

/** 수첩과 추억 카드에 보일 단골의 얼굴. 영업 화면과 같은 그림이다 */
export function avatarArt(avatar: Avatar, mood: Mood = "calm"): HTMLCanvasElement {
  return artCanvas("avatar", 120, 128, (ctx) => {
    ctx.translate(60, 56);
    drawPerson(ctx, 39, 80, {
      clothes: REGULAR_CLOTHES,
      avatar,
      birthday: false,
      mood,
      trait: null,
      pondering: false,
    });
  });
}
