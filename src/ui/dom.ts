import { drawAlley, drawAwning } from "../art/alley";
import { artCanvas } from "../art/clay";
import { drawMenuIcon, type MenuIcon } from "../art/props";

/** 영업 중에 연달아 누르던 손가락이 방금 뜬 화면의 단추를 누르지 않게 한다 */
const OPEN_GUARD_MS = 400;

/** false를 돌려주면 화면이 그대로 남아 단추를 다시 누를 수 있다 */
export type Press = () => void | false;

export interface ScreenButton {
  label: string;
  /** tile은 옆으로 나란히 놓인다 */
  kind: "primary" | "secondary" | "small" | "tile";
  icon?: MenuIcon;
  /** 아직 누를 수 없는 단추. 이유는 label에 적는다 */
  disabled?: boolean;
  onPress: Press;
}

const root = (): HTMLElement => {
  const element = document.getElementById("ui");
  if (!element) throw new Error("#ui 요소가 없습니다.");
  return element;
};

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

export type ButtonMaker = (className: string, label: string, onPress: Press) => HTMLButtonElement;

/** 한 화면의 단추를 만든다. 화면을 넘기는 단추는 화면마다 한 번만 듣는다. */
export function buttonMaker(guardMs = OPEN_GUARD_MS): ButtonMaker {
  const shownAt = performance.now();
  let used = false;
  return (className, label, onPress) => {
    const button = el("button", className, label);
    button.type = "button";
    // click은 손을 뗀 뒤에 오므로, 화면이 사라져도 같은 터치가 캔버스에 닿지 않는다
    button.addEventListener("click", () => {
      if (used || performance.now() - shownAt < guardMs) return;
      used = true;
      if (onPress() === false) used = false;
    });
    return button;
  };
}

const iconArt = (icon: MenuIcon): HTMLCanvasElement =>
  artCanvas("icon", 44, 44, (ctx) => {
    ctx.translate(22, 22);
    drawMenuIcon(ctx, icon);
  });

const awningArt = (): HTMLCanvasElement => artCanvas("awning", 360, 34, (ctx) => drawAwning(ctx, 0, 0, 360, 28, 10));

/** 앞의 화면을 지우고 띄운다. body의 단추도 같은 make로 만든다. */
export function show(
  name: string,
  title: string,
  body: readonly HTMLElement[],
  buttons: readonly ScreenButton[],
  make: ButtonMaker = buttonMaker(),
): void {
  const screen = el("section", `screen screen-${name}`);
  screen.setAttribute("aria-label", title);
  const actions = el("div", "actions");
  actions.append(
    ...buttons.map(({ label, kind, icon, disabled = false, onPress }) => {
      const button = make(`button button-${kind}`, label, onPress);
      button.disabled = disabled;
      if (icon !== undefined) button.prepend(iconArt(icon));
      return button;
    }),
  );
  const card = el("div", "card");
  // 시작 화면은 그림 위에 바로 놓고, 나머지는 차양이 달린 판에 놓는다
  if (name !== "home") card.append(awningArt());
  card.append(el("h1", "title", title), ...body, actions);
  screen.append(card);
  root().replaceChildren(screen);
  // 정지와 장사 끝은 뒤에 판이 비친다. 시작 화면은 수레 자리를 알고 난 뒤에 그린다
  if (!["home", "pause", "result"].includes(name)) paintAlley(window.innerHeight * 0.86);
}

/** 지금 화면 뒤에 겨울밤 골목을 그린다. 땅은 ground에서 시작한다 */
export function paintAlley(ground: number): void {
  const screen = root().querySelector<HTMLElement>(".screen");
  const [w, h] = [window.innerWidth, window.innerHeight];
  if (!screen || w === 0 || h === 0) return;
  screen.prepend(artCanvas("alley", w, h, (ctx) => drawAlley(ctx, w, h, ground, { x: w * 0.9, y: 34, r: 15 })));
}

/** 켜고 끄는 줄. 누르면 화면은 그대로 두고 바로 바뀐다 */
export function switchRow(
  make: ButtonMaker,
  label: string,
  hint: string | null,
  value: boolean,
  onChange: (next: boolean) => void,
): HTMLButtonElement {
  let on = value;
  const state = el("span", "switch-state");
  const draw = (): void => {
    state.textContent = on ? "켜짐" : "꺼짐";
    button.setAttribute("aria-checked", `${on}`);
  };
  const button = make("switch", "", () => {
    on = !on;
    draw();
    onChange(on);
    return false;
  });
  button.setAttribute("role", "switch");
  const text = el("span", "switch-text");
  text.append(el("strong", "", label));
  if (hint !== null) text.append(el("span", "", hint));
  button.append(text, state);
  draw();
  return button;
}

export function hideScreen(): void {
  root().replaceChildren();
}
