import { COLOR, css } from "../art/palette";
import type { Settings } from "../storage/save";

/** 큰 글씨 설정의 배율. 메뉴는 CSS의 --text, 영업 화면은 textScale로 받는다 */
export const LARGE_TEXT_SCALE = 1.2;

/** 그림과 같은 색과 글자 크기를 HTML 화면에 넘긴다 */
export function applyTheme({ largeText }: Settings): void {
  const { style } = document.documentElement;
  const { night, dusk, light, gold, cream, paper, wood, button, red, ink } = COLOR;
  for (const [name, color] of Object.entries({ night, dusk, light, gold, cream, paper, wood, button, red, ink })) {
    style.setProperty(`--${name}`, css(color));
  }
  style.setProperty("--text", largeText ? `${LARGE_TEXT_SCALE}` : "1");
}
