/** 영업 중에 연달아 누르던 손가락이 방금 뜬 화면의 단추를 누르지 않게 한다 */
const OPEN_GUARD_MS = 400;

/** false를 돌려주면 화면이 그대로 남아 단추를 다시 누를 수 있다 */
export type Press = () => void | false;

export interface ScreenButton {
  label: string;
  kind: "primary" | "secondary" | "small";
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
    ...buttons.map(({ label, kind, onPress }) => make(`button button-${kind}`, label, onPress)),
  );
  const card = el("div", "card");
  card.append(el("h1", "title", title), ...body, actions);
  screen.append(card);
  root().replaceChildren(screen);
}

export function hideScreen(): void {
  root().replaceChildren();
}
