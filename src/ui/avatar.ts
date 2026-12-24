import type { Avatar } from "../core/pack";
import { artCanvas } from "../art/clay";
import { drawPerson, regularLook, type Mood } from "../art/people";

/** 수첩과 추억 카드에 보일 단골의 얼굴. 영업 화면과 같은 그림이다 */
export function avatarArt(avatar: Avatar, mood: Mood = "calm"): HTMLCanvasElement {
  return artCanvas("avatar", 120, 128, (ctx) => {
    ctx.translate(60, 66);
    drawPerson(ctx, 0.9, 66, {
      ...regularLook(avatar),
      birthday: false,
      mood,
      trait: null,
      pondering: false,
    });
  });
}
