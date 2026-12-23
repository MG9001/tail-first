import type Phaser from "phaser";
import { SellScene, type SellSceneData } from "./scenes/SellScene";
import { applyRun, finishTutorial, type RunResult } from "./storage/save";
import { createStore, indexedDbBackend } from "./storage/store";
import { currentDevice, shouldGuideInstall } from "./ui/platform";
import { hideScreen, showHome, showInstallGuide, showPause, showResult } from "./ui/screens";

/** 화면 흐름과 저장을 잇는다. */
export async function startApp(game: Phaser.Game): Promise<void> {
  if (!game.scene.isBooted) {
    await new Promise<void>((resolve) => game.events.once("ready", () => resolve()));
  }
  const scene = new SellScene();
  game.scene.add("sell", scene);

  const store = createStore(indexedDbBackend());
  let save = await store.load();

  const play = (kind: SellSceneData["kind"]): void => {
    hideScreen();
    game.scene.start("sell", { kind, onTutorialEnd, onPause, onEnd } satisfies SellSceneData);
  };
  const playScore = (): void => play("score");
  const playTutorial = (): void => play("tutorial");

  const onTutorialEnd = (): void => {
    save = finishTutorial(save);
    void store.save(save);
    // 장면이 자기 일을 마친 뒤에 다시 시작한다
    queueMicrotask(playScore);
  };

  const onPause = (): void => {
    showPause({
      onResume: () => {
        hideScreen();
        scene.resumeShift();
      },
      onQuit: () => scene.quitShift(),
    });
  };

  const onEnd = (run: RunResult): void => {
    void finishRun(run);
  };
  const finishRun = async (run: RunResult): Promise<void> => {
    const isNewBest = run.score > save.best.normal.score;
    save = applyRun(save, run);
    const saved = await store.save(save);
    showResult({
      run,
      best: save.best.normal,
      isNewBest,
      wallet: save.wallet,
      saved,
      onRetry: playScore,
      onHome: goHome,
    });
  };

  const goHome = (): void => {
    game.scene.stop("sell");
    showHome({
      best: save.best.normal,
      wallet: save.wallet,
      onStart: playScore,
      onTutorial: playTutorial,
    });
  };

  // 돌아와도 바로 이어지지 않고 정지 화면에서 "계속하기"를 눌러야 한다
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) scene.pauseShift();
  });

  if (save.tutorialDone) goHome();
  else if (shouldGuideInstall(currentDevice())) showInstallGuide({ onContinue: playTutorial });
  else playTutorial();
}
