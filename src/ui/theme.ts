import { COLOR, css } from "../art/palette";
import { grainTile } from "../art/paper";
import type { Settings } from "../storage/save";

/** 큰 글씨 설정의 배율. 메뉴는 CSS의 --text, 영업 화면은 textScale로 받는다 */
export const LARGE_TEXT_SCALE = 1.2;

/** 그림과 같은 색, 종이 결, 글자 크기를 HTML 화면에 넘긴다 */
export function applyTheme({ largeText }: Settings): void {
  const { style } = document.documentElement;
  const { night, panel, iron, ironDark, light, cream, brown } = COLOR;
  for (const [name, color] of Object.entries({ night, panel, iron, ink: ironDark, light, cream, brown })) {
    style.setProperty(`--${name}`, css(color));
  }
  if (style.getPropertyValue("--grain") === "") style.setProperty("--grain", `url(${grainTile().toDataURL()})`);
  style.setProperty("--text", largeText ? `${LARGE_TEXT_SCALE}` : "1");
}
