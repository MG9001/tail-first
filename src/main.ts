import Phaser from "phaser";
import { BakeScene } from "./scenes/BakeScene";
import { PIXEL_RATIO } from "./scenes/pixelRatio";
import { VIEW_WIDTH, viewHeightFor } from "./scenes/view";

const parent = document.getElementById("game");
if (!parent) throw new Error("#game 요소가 없습니다.");

const height = () => viewHeightFor(parent.clientWidth, parent.clientHeight) * PIXEL_RATIO;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  width: VIEW_WIDTH * PIXEL_RATIO,
  height: height(),
  backgroundColor: "#1F2A44",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 },
  audio: { noAudio: true },
  scene: BakeScene,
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
