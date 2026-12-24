import Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import { clampDelta } from "../core/baking";
import { livesLeft, SCORE_RULES } from "../core/modes/score";
import {
  advanceShift,
  createShift,
  discardBun,
  tapMold,
  tapSeat,
  type ShiftEvent,
  type ShiftResult,
  type ShiftRules,
  type ShiftState,
} from "../core/shift";
import {
  advanceTutorial,
  chooseTutorialFilling,
  createTutorial,
  tapTutorialMold,
  tapTutorialSeat,
  TUTORIAL_RULES,
  tutorialGuide,
  tutorialStep,
  tutorialTarget,
  type TutorialState,
} from "../core/tutorial";
import type { Visitor } from "../core/orders";
import type { RunResult } from "../storage/save";
import { COLOR, drawMold, gradedBun, panel, stamp, type G } from "./draw";
import { drawCustomer, drawHearts, seatParts } from "./drawSell";
import { bannerFor, noteEvent, tickNotices, type Notice } from "./messages";
import { PIXEL_RATIO } from "./pixelRatio";
import { isNameLit, SellHud } from "./sellHud";
import { createSellLayout, stackTray, type SellLayout, type TrayStack } from "./sellLayout";
import { contains, VIEW_WIDTH, type Rect } from "./view";

export interface SellSceneData {
  kind: "tutorial" | "score";
  /** 오늘 올 수첩의 단골. 비었으면 골목 주민이 온다 */
  regulars: readonly Visitor[];
  secretName?: string;
  onTutorialEnd(): void;
  onPause(): void;
  onEnd(result: RunResult): void;
}

/** "잘했어요!"를 읽을 시간 */
const TUTORIAL_DONE_SEC = 1.5;
/** HTML 단추를 두 번 누른 손가락이 틀이나 손님까지 누르지 않게 한다 */
const START_GUARD_SEC = 0.3;

/** 영업 장면. 규칙은 core가 정하고, 여기서는 상태를 그리고 누른 곳을 전달한다. */
export class SellScene extends Phaser.Scene {
  private hooks!: SellSceneData;
  private scoreRules: ShiftRules = SCORE_RULES;
  private shift: ShiftState = createShift(SCORE_RULES);
  /** 튜토리얼 중일 때만 있다 */
  private tutorial: TutorialState | null = null;
  private layout!: SellLayout;
  private g!: G;
  private hud!: SellHud;

  private filling: FillingId = "redbean";
  /** 버리려고 고른 진열대 칸 */
  private trayPick: FillingId | null = null;
  private notices: readonly Notice[] = [];
  private paused = false;
  /** 시작하기 전에도 true라서 밖에서 멈추라고 해도 아무 일이 없다 */
  private ended = true;
  private guardSec = 0;
  private doneSec = 0;

  constructor() {
    super("sell");
  }

  /** 다시 하기도 같은 장면을 다시 시작하므로 모든 값을 여기서 되돌린다. */
  init(hooks: SellSceneData): void {
    this.hooks = hooks;
    this.scoreRules = { ...SCORE_RULES, regulars: hooks.regulars };
    this.shift = createShift(this.scoreRules);
    this.tutorial = hooks.kind === "tutorial" ? createTutorial() : null;
    this.filling = "redbean";
    this.trayPick = null;
    this.notices = [];
    this.paused = false;
    this.ended = false;
    this.guardSec = START_GUARD_SEC;
    this.doneSec = 0;
  }

  create(): void {
    this.g = this.add.graphics();
    this.hud = new SellHud(this, this.hooks.secretName);
    this.relayout();

    this.input.on("pointerdown", this.onDown, this);
    this.scale.on("resize", this.relayout, this);
    this.events.once("shutdown", () => {
      this.input.off("pointerdown", this.onDown, this);
      this.scale.off("resize", this.relayout, this);
    });
  }

  override update(): void {
    // Phaser의 보정된 delta 대신 실제 경과 시간을 쓴다.
    if (this.running) this.step(clampDelta(this.game.loop.rawDelta / 1000));
    this.draw();
  }

  pauseShift(): void {
    if (!this.running || this.tutorial !== null) return;
    this.paused = true;
    this.hooks.onPause();
  }

  resumeShift(): void {
    if (!this.paused || this.ended) return;
    this.paused = false;
    this.guardSec = START_GUARD_SEC;
  }

  quitShift(): void {
    if (this.tutorial === null) this.finish();
  }

  private get running(): boolean {
    return !this.paused && !this.ended;
  }

  /** 튜토리얼과 점수 모드가 같은 모양의 판을 쓴다 */
  private get board(): ShiftState {
    return this.tutorial?.shift ?? this.shift;
  }

  private get rules(): ShiftRules {
    return this.tutorial === null ? this.scoreRules : TUTORIAL_RULES;
  }

  private get open(): readonly FillingId[] {
    return this.rules.openFillings(this.board.score);
  }

  /** 판을 한 번만 끝낸다. */
  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    if (this.tutorial !== null) this.hooks.onTutorialEnd();
    else this.hooks.onEnd({ score: this.shift.score, combo: this.shift.maxCombo });
  }

  private step(deltaSec: number): void {
    this.guardSec = Math.max(this.guardSec - deltaSec, 0);
    if (this.tutorial !== null) {
      this.tutorial = advanceTutorial(this.tutorial, deltaSec);
      if (tutorialStep(this.tutorial) !== "done") return;
      this.doneSec += deltaSec;
      if (this.doneSec >= TUTORIAL_DONE_SEC) this.finish();
      return;
    }
    this.notices = tickNotices(this.notices, deltaSec);
    this.apply(advanceShift(this.shift, deltaSec, this.scoreRules, Math.random));
  }

  private apply({ state, events }: ShiftResult): void {
    this.shift = state;
    if (this.trayPick !== null && !state.tray.some((bun) => bun.filling === this.trayPick)) {
      this.trayPick = null;
    }
    if (this.open.length !== this.layout.fillings.length) this.relayout();
    if (events.length > 0) this.report(events);
  }

  private report(events: readonly ShiftEvent[]): void {
    this.notices = events.reduce(
      (notices, event) => noteEvent(notices, event, this.hooks.secretName),
      this.notices,
    );
    this.hud.popups(events);
    if (events.some((event) => event.type === "over")) this.finish();
  }

  /** 화면 크기나 열린 속 수가 바뀌면 배치만 다시 만든다. */
  private relayout(): void {
    const height = this.scale.gameSize.height / PIXEL_RATIO;
    this.cameras.main.setZoom(PIXEL_RATIO).centerOn(VIEW_WIDTH / 2, height / 2);
    const { columns, rows } = BALANCE.mold;
    const { open } = this;
    this.layout = createSellLayout(height, {
      columns,
      rows,
      seats: this.rules.seats,
      fillings: open.length,
    });
    this.hud.relayout(this.layout, open, this.tutorial !== null);
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (!this.running || this.guardSec > 0) return;
    const { worldX: x, worldY: y } = pointer;
    const hit = (rects: readonly Rect[]): number => rects.findIndex((r) => contains(r, x, y));
    const { layout } = this;

    if (contains(layout.pause, x, y)) {
      if (this.tutorial !== null) this.finish();
      else this.pauseShift();
      return;
    }
    const seat = hit(layout.seats);
    if (seat >= 0) return this.onSeat(seat);
    const mold = hit(layout.molds);
    if (mold >= 0) return this.onMold(mold);
    const filling = this.open[hit(layout.fillings)];
    if (filling !== undefined) return this.onFilling(filling);

    if (this.tutorial !== null) return;
    const stack = this.open[hit(layout.tray)];
    if (stack !== undefined) this.onTray(stack);
    else if (contains(layout.trash, x, y) && this.trayPick !== null) {
      this.apply(discardBun(this.shift, this.trayPick));
    }
  }

  private onSeat(seat: number): void {
    if (this.tutorial !== null) this.tutorial = tapTutorialSeat(this.tutorial, seat);
    else this.apply(tapSeat(this.shift, seat, this.scoreRules));
  }

  private onMold(index: number): void {
    if (this.tutorial !== null) this.tutorial = tapTutorialMold(this.tutorial, index);
    else this.apply(tapMold(this.shift, index, this.filling, this.scoreRules));
  }

  private onFilling(filling: FillingId): void {
    if (this.tutorial !== null) this.tutorial = chooseTutorialFilling(this.tutorial, filling);
    else this.filling = filling;
  }

  /** 고른 칸을 다시 누르면 푼다. 빈 칸은 고르지 않는다. */
  private onTray(filling: FillingId): void {
    const has = this.shift.tray.some((bun) => bun.filling === filling);
    this.trayPick = has && this.trayPick !== filling ? filling : null;
  }

  private draw(): void {
    const g = this.g.clear();
    const { layout, tutorial, board, rules, open } = this;
    const stacks = stackTray(board.tray, open);

    if (tutorial === null) drawHearts(g, layout.lives, livesLeft(board), BALANCE.score.lives);
    panel(g, layout.pause, COLOR.panel);
    this.drawSeats(g);
    layout.molds.forEach((r, i) => drawMold(g, r, board.molds[i]!, rules.perfectTo));
    this.drawTray(g, stacks);
    this.drawFillings(g);

    const target = tutorial && tutorialTarget(tutorial);
    if (target) {
      const rects = { mold: layout.molds, filling: layout.fillings, seat: layout.seats };
      outline(g, rects[target.kind][target.index]!, COLOR.light);
    }
    this.hud.update(g, {
      state: board,
      rules,
      tutorial: tutorial !== null,
      banner: tutorial
        ? { text: tutorialGuide(tutorial), filling: null }
        : bannerFor(this.notices, board.upcoming, board.queue.length),
      stacks,
      trashOn: this.trayPick !== null,
    });
  }

  private drawSeats(g: G): void {
    // 옆 손님을 가리지 않도록 바탕부터 모두 칠한다
    this.layout.seats.forEach((r) => panel(g, r, COLOR.panel));
    this.layout.seats.forEach((r, i) => {
      const customer = this.board.seats[i];
      if (!customer) return;
      if (isNameLit(customer, this.rules)) panel(g, seatParts(r).name, COLOR.light, 6);
      drawCustomer(g, r, customer);
    });
  }

  private drawTray(g: G, stacks: readonly (TrayStack | null)[]): void {
    this.layout.tray.forEach((r, i) => {
      const x = r.x + r.w / 2;
      const y = r.y + r.h * 0.46;
      const width = Math.min(r.w - 10, r.h * 0.78);
      const stack = stacks[i];
      panel(g, r, COLOR.iron, 8);
      if (!stack) {
        g.fillStyle(COLOR.ironDark, 0.3).fillEllipse(x, y, width * 0.8, width * 0.45);
        return;
      }
      gradedBun(g, x, y, width, stack.worst, stack.filling);
      if (stack.filling === this.trayPick) outline(g, r, COLOR.cream);
    });
    panel(g, this.layout.trash, this.trayPick === null ? COLOR.panel : COLOR.light);
  }

  private drawFillings(g: G): void {
    const chosen = this.tutorial === null ? this.filling : this.tutorial.filling;
    this.layout.fillings.forEach((r, i) => {
      const id = this.open[i]!;
      panel(g, r, COLOR.panel);
      // 주황 테두리는 튜토리얼에서 눌러야 할 곳에만 쓴다
      if (id === chosen) outline(g, r, COLOR.cream);
      stamp(g, r.x + r.w / 2, r.y + (r.h - 18) / 2 + 1, 24, id);
    });
  }
}

function outline(g: G, r: Rect, color: number): void {
  g.lineStyle(4, color).strokeRoundedRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10);
}
