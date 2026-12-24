import Phaser from "phaser";
import { startApp } from "./app";
import { BakeScene } from "./scenes/BakeScene";
import { PIXEL_RATIO } from "./scenes/pixelRatio";
import { VIEW_WIDTH, viewHeightFor } from "./scenes/view";

const parent = document.getElementById("game");
if (!parent) throw new Error("#game 요소가 없습니다.");

/** 주소에 ?trial을 붙이면 1단계의 6칸/12칸 비교 화면만 연다. */
const trial = new URLSearchParams(location.search).has("trial");
if (trial) document.title += " - 손맛 시험판";

const height = () => viewHeightFor(parent.clientWidth, parent.clientHeight) * PIXEL_RATIO;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  width: VIEW_WIDTH * PIXEL_RATIO,
  height: height(),
  backgroundColor: "#141C3D",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // 창의 입력까지 들으면 HTML 화면이 사라질 때 그 위의 손가락이 눌린 채로 남는다
  input: { activePointers: 3, windowEvents: false },
  audio: { noAudio: true },
  scene: trial ? BakeScene : [],
});

// 주소창이 접히거나 화면이 돌아가면 세로 길이를 다시 맞춘다.
new ResizeObserver(() => {
  if (!game.isBooted) return;
  // setGameSize는 저장해 둔 부모 크기로 맞추므로 먼저 새 크기를 읽게 한다.
  game.scale.getParentBounds();
  game.scale.setGameSize(VIEW_WIDTH * PIXEL_RATIO, height());
}).observe(parent);

// 개발 서버에서만 화면 확인용으로 노출한다. 배포 빌드에는 들어가지 않는다.
if (import.meta.env.DEV) Object.assign(window, { __game: game });

/** 그림 속 글자는 한 번만 그리므로 글꼴을 먼저 받는다. 늦으면 기기의 글꼴로 시작한다 */
const FONT_WAIT_MS = 4000;
const fontReady = Promise.race([
  document.fonts.load('20px "Jua"', "꼬리부터 한입").catch(() => []),
  new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
]);
if (!trial) void fontReady.then(() => startApp(game));

// 새 버전은 뒤에서 받아 두고, 게임을 완전히 닫았다 열 때 바뀐다. 하던 판이 끊기지 않는다
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register(new URL("sw.js", document.baseURI)).catch(() => undefined);
}
