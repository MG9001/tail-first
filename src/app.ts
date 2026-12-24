import type Phaser from "phaser";
import { createSound } from "./audio/sound";
import { createScoreRules, recordKey, type Difficulty, type UpgradeId } from "./core/modes/score";
import { toVisitors } from "./core/orders";
import { createNotebook } from "./notebook";
import { SellScene, type SellSceneData } from "./scenes/SellScene";
import {
  applyRun,
  buyUpgrade,
  changeSettings,
  finishTutorial,
  hasMemoryCard,
  isHardUnlocked,
  keepRegulars,
  type RunResult,
  type SaveData,
  type Settings,
} from "./storage/save";
import { createStore, indexedDbBackend } from "./storage/store";
import { hideScreen } from "./ui/dom";
import { currentDevice, inAppBrowser, kakaoExternalUrl, shouldGuideInstall } from "./ui/platform";
import { resultImage } from "./ui/resultImage";
import {
  showBrowserGuide,
  showHome,
  showInstallGuide,
  showPause,
  showResult,
  showSettings,
} from "./ui/screens";
import { shareFile } from "./ui/shareFile";
import { showShop } from "./ui/shopScreen";
import { applyTheme, LARGE_TEXT_SCALE } from "./ui/theme";

const canVibrate = typeof navigator.vibrate === "function";

/** 화면 흐름과 저장을 잇는다. */
export async function startApp(game: Phaser.Game): Promise<void> {
  if (!game.scene.isBooted) {
    await new Promise<void>((resolve) => game.events.once("ready", () => resolve()));
  }
  const scene = new SellScene();
  game.scene.add("sell", scene);

  const store = createStore(indexedDbBackend());
  const device = currentDevice();
  const inApp = inAppBrowser(device.userAgent);
  const notebook = createNotebook({
    notice:
      inApp === null
        ? null
        : "다른 앱 안에서 열려 있어요. 파일을 주고받으려면 기본 브라우저로 열어 주세요",
    onClose: () => goHome(),
    perfectOf: (id) => save.perfectByRegular[id] ?? 0,
    onRemoved: (remaining) => {
      void store.update((saved) => keepRegulars(saved, remaining)).then(({ data }) => (save = data));
    },
  });
  let [save] = await Promise.all([store.load(), notebook.load()]);
  applyTheme(save.settings);
  const sound = createSound(save.settings.sound);
  document.getElementById("ui")?.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) sound.play("tap");
  });

  /** 화면에 먼저 반영하고 저장한다. 연달아 바꿔도 늦게 끝난 저장이 되돌리지 않는다 */
  const setSettings = (change: Partial<Settings>): void => {
    save = changeSettings(save, change);
    applyTheme(save.settings);
    sound.setEnabled(save.settings.sound);
    void store.update((saved) => changeSettings(saved, change));
  };

  const play = (kind: SellSceneData["kind"], difficulty: Difficulty = "normal"): void => {
    hideScreen();
    const { regulars, secretFillingName } = notebook.pack;
    const { settings, upgrades } = save;
    const { relaxed } = settings;
    const rules = createScoreRules({ difficulty, relaxed, upgrades, regulars: toVisitors(regulars, new Date()) });
    game.scene.start("sell", {
      kind,
      rules,
      fan: upgrades.includes("fan"),
      textScale: settings.largeText ? LARGE_TEXT_SCALE : 1,
      secretName: secretFillingName,
      sound,
      buzz: (pattern) => {
        if (canVibrate && save.settings.vibration) navigator.vibrate(pattern as number | number[]);
      },
      onTutorialEnd,
      onPause,
      onEnd: (run) => void finishRun(run, difficulty, relaxed),
    } satisfies SellSceneData);
  };
  const playScore = (): void => play("score");
  const playTutorial = (): void => play("tutorial");

  const onTutorialEnd = (): void => {
    void store.update(finishTutorial).then(({ data }) => (save = data));
    // 장면이 자기 일을 마친 뒤에 다시 시작한다
    queueMicrotask(playScore);
  };

  const onPause = (): void => {
    showPause({
      sound: save.settings.sound,
      onSound: (on) => setSettings({ sound: on }),
      onResume: () => {
        hideScreen();
        scene.resumeShift();
      },
      onQuit: () => scene.quitShift(),
    });
  };

  const finishRun = async (run: RunResult, difficulty: Difficulty, relaxed: boolean): Promise<void> => {
    const record = recordKey({ difficulty, relaxed });
    // 그 사이 다른 창이 세운 기록까지 넘어야 새 기록이다
    let before: SaveData = save;
    const { data, saved } = await store.update((latest: SaveData) => {
      before = latest;
      return applyRun(latest, run, record);
    });
    save = data;
    const isNewBest = run.score > before.best[record].score;
    // 공유 창은 누른 바로 그때 열어야 하므로 이미지를 미리 만들어 둔다
    const image = resultImage({ score: run.score, combo: run.combo, record, isNewBest });
    showResult({
      record,
      run,
      best: save.best[record],
      isNewBest,
      hardOpened: isHardUnlocked(save) && !isHardUnlocked(before),
      newCards: notebook.pack.regulars
        .filter(({ id }) => hasMemoryCard(save, id) && !hasMemoryCard(before, id))
        .map(({ name }) => name),
      wallet: save.wallet,
      saved,
      onShare: () => void image.then((file) => file && shareFile(file)),
      onRetry: () => play("score", difficulty),
      onHome: goHome,
    });
  };

  const openShop = (message: string | null = null): void => {
    showShop({
      save,
      message,
      onBuy: (id) => void buy(id),
      onClose: goHome,
    });
  };
  const buy = async (id: UpgradeId): Promise<void> => {
    const { data, saved } = await store.update((latest) => buyUpgrade(latest, id));
    save = data;
    if (save.upgrades.includes(id)) sound.play("unlock");
    openShop(saved ? null : "산 것을 저장하지 못했어요. 게임을 닫으면 사라져요");
  };

  const openSettings = (): void => {
    showSettings({
      settings: save.settings,
      canVibrate,
      onChange: setSettings,
      onTutorial: playTutorial,
      onClose: goHome,
    });
  };

  const goHome = (): void => {
    game.scene.stop("sell");
    const record = recordKey({ difficulty: "normal", relaxed: save.settings.relaxed });
    showHome({
      record,
      best: save.best[record],
      hardBest: save.best.hard,
      hardUnlocked: isHardUnlocked(save),
      wallet: save.wallet,
      onStart: playScore,
      onHard: () => play("score", "hard"),
      onShop: () => openShop(),
      onNotebook: notebook.open,
      onSettings: openSettings,
    });
  };

  // 돌아와도 바로 이어지지 않고 정지 화면에서 "계속하기"를 눌러야 한다
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) scene.pauseShift();
  });

  if (save.tutorialDone) goHome();
  else if (inApp !== null) {
    const openExternal = (): void => location.assign(kakaoExternalUrl(location.href));
    showBrowserGuide({
      onOpen: inApp === "kakaotalk" ? openExternal : null,
      onContinue: playTutorial,
    });
  } else if (shouldGuideInstall(device)) showInstallGuide({ onContinue: playTutorial });
  else playTutorial();
}
