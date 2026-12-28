import Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import { clampDelta } from "../core/baking";
import { livesLeft, SCORE_RULES } from "../core/modes/score";
import { drawStage } from "../art/alley";
import { COLOR } from "../art/palette";
import { drawMorak, MORAK } from "../art/people";
import { drawPauseButton, drawTrash } from "../art/props";
import { eventBuzz, eventSound, moveSound } from "../audio/cues";
import type { Sound } from "../audio/sound";
import {
  advanceShift,
  createShift,
  discardBun,
  tapMold,
  tapSeat,
  type Customer,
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
import type { RunResult } from "../storage/save";
import {
  COUNTER_RISE,
  moldBunWidth,
  putBun,
  putCard,
  putCustomer,
  putFilling,
  putGriddle,
  putHearts,
  putMold,
  putOutline,
  putPile,
  putRack,
  trayBunWidth,
  type CustomerPose,
} from "./drawSell";
import { easeOut, flightAt, Fx } from "./fx";
import { clearArt, Layer } from "./layer";
import { boardMoves, type Move } from "./moves";
import { bannerFor, noteEvent, tickNotices, type Notice } from "./messages";
import { PIXEL_RATIO } from "./pixelRatio";
import { isNameLit, MORAK_WIDTH, SellHud } from "./sellHud";
import { createSellLayout, stackTray, type SellLayout, type TrayStack } from "./sellLayout";
import { contains, VIEW_WIDTH, type Rect } from "./view";

export interface SellSceneData {
  kind: "tutorial" | "score";
  /** 점수 모드의 규칙. 난이도, 여유 모드, 장비, 오늘 올 단골이 이미 들어 있다 */
  rules: ShiftRules;
  /** 부채가 있으면 딱 좋은 붕어빵이 반짝인다 */
  fan: boolean;
  /** 글자 크기의 배율 */
  textScale: number;
  sound: Sound;
  /** 진동 설정을 켰을 때만 울린다 */
  buzz(pattern: number | readonly number[]): void;
  secretName?: string;
  onTutorialEnd(): void;
  onPause(): void;
  onEnd(result: RunResult): void;
}

/** "잘했어요!"를 읽을 시간 */
const TUTORIAL_DONE_SEC = 1.5;
/** HTML 단추를 두 번 누른 손가락이 틀이나 손님까지 누르지 않게 한다 */
const START_GUARD_SEC = 0.3;
const ENTER_SEC = 0.35;
const TRASH_WIDTH = 24;
/** 한 번에 여러 개를 건넬 때 하나씩 뒤따라가는 간격 */
const HAND_GAP_SEC = 0.07;

/** 영업 장면. 규칙은 core가 정하고, 여기서는 상태를 그리고 누른 곳을 전달한다. */
export class SellScene extends Phaser.Scene {
  private hooks!: SellSceneData;
  private scoreRules: ShiftRules = SCORE_RULES;
  private shift: ShiftState = createShift(SCORE_RULES);
  /** 튜토리얼 중일 때만 있다 */
  private tutorial: TutorialState | null = null;
  private layout!: SellLayout;
  /** 골목과 수레부터 손님, 틀까지 */
  private base!: Layer;
  /** 글자보다 앞에 보이는 날아가는 붕어빵 */
  private front!: Layer;
  private fx = new Fx(false);
  /** 그림자 움직임에 쓰는 흐른 시간 */
  private clock = 0;
  /** 지금 그림을 만든 화면 높이 */
  private artHeight = 0;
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
    this.scoreRules = hooks.rules;
    this.shift = createShift(this.scoreRules);
    this.tutorial = hooks.kind === "tutorial" ? createTutorial() : null;
    this.filling = "redbean";
    this.trayPick = null;
    this.notices = [];
    this.paused = false;
    this.ended = false;
    this.guardSec = START_GUARD_SEC;
    this.doneSec = 0;
    this.clock = 0;
    this.fx = new Fx(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  create(): void {
    this.base = new Layer(this, 0);
    this.front = new Layer(this, 2);
    this.hud = new SellHud(this, this.hooks.textScale, this.hooks.secretName);
    this.relayout();

    this.input.on("pointerdown", this.onDown, this);
    this.scale.on("resize", this.relayout, this);
    this.events.once("shutdown", () => {
      this.input.off("pointerdown", this.onDown, this);
      this.scale.off("resize", this.relayout, this);
      this.hooks.sound.sizzle(0);
      clearArt(this);
    });
  }

  override update(): void {
    // Phaser의 보정된 delta 대신 실제 경과 시간을 쓴다.
    if (this.running) this.step(clampDelta(this.game.loop.rawDelta / 1000));
    const cooking = this.board.molds.filter(({ phase }) => phase === "cookingFront" || phase === "cookingBack");
    this.hooks.sound.sizzle(this.running ? cooking.length : 0);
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
    else {
      const { score, maxCombo, perfects } = this.shift;
      this.hooks.onEnd({ score, combo: maxCombo, perfects });
    }
  }

  private step(deltaSec: number): void {
    this.guardSec = Math.max(this.guardSec - deltaSec, 0);
    this.clock += deltaSec;
    this.fx.step(deltaSec);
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
    for (const event of events) {
      this.fx.react(event);
      const sound = eventSound(event);
      if (sound !== null) this.hooks.sound.play(sound);
      const buzz = eventBuzz(event);
      if (buzz !== null) this.hooks.buzz(buzz);
    }
    if (events.some((event) => event.type === "over")) this.finish();
  }

  /** 화면 크기나 열린 속 수가 바뀌면 배치만 다시 만든다. */
  private relayout(): void {
    const height = this.scale.gameSize.height / PIXEL_RATIO;
    if (height !== this.artHeight) {
      // 주소창이 접히며 크기가 여러 번 바뀌어도 예전 크기의 그림을 쌓아 두지 않는다
      this.base.reset();
      this.front.reset();
      clearArt(this);
      this.artHeight = height;
    }
    this.cameras.main.setZoom(PIXEL_RATIO).centerOn(VIEW_WIDTH / 2, height / 2);
    // 두 난이도 모두 가로 칸 수가 같다
    const { columns } = BALANCE.mold;
    const rows = this.rules.moldCount / columns;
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
      const { trayPick } = this;
      this.tapBoard(() => this.apply(discardBun(this.shift, trayPick)));
    }
  }

  private onSeat(seat: number): void {
    this.tapBoard(() => {
      if (this.tutorial !== null) this.tutorial = tapTutorialSeat(this.tutorial, seat);
      else this.apply(tapSeat(this.shift, seat, this.scoreRules));
    }, seat);
  }

  private onMold(index: number): void {
    this.tapBoard(() => {
      if (this.tutorial !== null) this.tutorial = tapTutorialMold(this.tutorial, index);
      else this.apply(tapMold(this.shift, index, this.filling, this.scoreRules));
    });
  }

  /** 누른 일을 규칙에 넘기고, 달라진 만큼 움직임과 소리를 붙인다 */
  private tapBoard(tap: () => void, seat?: number): void {
    const before = this.board;
    tap();
    const moves = boardMoves(before, this.board, seat);
    // 여러 개를 한 번에 건네도 소리는 한 번만 난다
    for (const sound of new Set(moves.map(moveSound))) this.hooks.sound.play(sound);
    moves.forEach((move, i) => this.animate(move, i * HAND_GAP_SEC));
  }

  private animate(move: Move, delaySec: number): void {
    const { molds, seats, trash } = this.layout;
    const center = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];
    if (move.type === "take") {
      const mold = molds[move.mold]!;
      const tray = this.trayCell(move.bun.filling);
      this.fx.fly(move.bun, center(mold), center(tray), [moldBunWidth(mold), trayBunWidth(tray)]);
    } else if (move.type === "burnt") {
      const mold = molds[move.mold]!;
      const [x, y] = center(mold);
      this.fx.fly({ filling: move.filling, grade: "burnt" }, [x, y], [x, y + mold.h * 0.6], [moldBunWidth(mold), 12]);
    } else if (move.type === "hand") {
      const tray = this.trayCell(move.bun.filling);
      this.fx.fly(move.bun, center(tray), center(seats[move.seat]!), [trayBunWidth(tray), 34], delaySec);
    } else if (move.type === "toss") {
      const tray = this.trayCell(move.bun.filling);
      this.fx.fly(move.bun, center(tray), center(trash), [trayBunWidth(tray), TRASH_WIDTH]);
    }
  }

  private trayCell(filling: FillingId): Rect {
    return this.layout.tray[Math.max(this.open.indexOf(filling), 0)]!;
  }

  private onFilling(filling: FillingId): void {
    this.hooks.sound.play("tap");
    if (this.tutorial !== null) this.tutorial = chooseTutorialFilling(this.tutorial, filling);
    else this.filling = filling;
  }

  /** 고른 칸을 다시 누르면 푼다. 빈 칸은 고르지 않는다. */
  private onTray(filling: FillingId): void {
    this.hooks.sound.play("tap");
    const has = this.shift.tray.some((bun) => bun.filling === filling);
    this.trayPick = has && this.trayPick !== filling ? filling : null;
  }

  private draw(): void {
    const { layout, tutorial, board, rules, open, base, fx } = this;
    const stacks = stackTray(board.tray, open);
    fx.watchSeats(board.seats);

    base.begin();
    this.drawStage();
    if (tutorial === null) putHearts(base, layout.lives, livesLeft(board, rules.lives), rules.lives);
    this.drawTopRight();
    this.drawSeats();
    putGriddle(base, layout.molds);
    const shine = this.hooks.fan && tutorial === null ? 0.5 + 0.5 * Math.sin(this.clock * 7) : null;
    layout.molds.forEach((r, i) => putMold(base, r, board.molds[i]!, rules.perfectTo, shine));
    this.drawTray(stacks);
    this.drawFillings();
    this.drawMorak();

    const target = tutorial && tutorialTarget(tutorial);
    if (target) {
      const rects = { mold: layout.molds, filling: layout.fillings, seat: layout.seats };
      const alpha = fx.still ? 1 : 0.7 + 0.3 * Math.sin(this.clock * 6);
      putOutline(base, rects[target.kind][target.index]!, COLOR.gold, alpha);
    }
    this.hud.update(base, {
      state: board,
      rules,
      tutorial: tutorial !== null,
      banner: tutorial
        ? { text: tutorialGuide(tutorial), filling: null }
        : bannerFor(this.notices, board.upcoming, board.queue.length),
      stacks,
      trashOn: this.trayPick !== null,
      chosen: open.findIndex((id) => id === this.chosen),
      comboScale: fx.comboScale,
    });
    base.end();

    this.front.begin();
    for (const flight of fx.flights) {
      const { x, y, width } = flightAt(flight);
      // 폭마다 새로 그리지 않고 처음 크기의 그림을 줄인다
      const scale = width / flight.widths[0];
      putBun(this.front, x, y, flight.widths[0], flight.grade, flight.filling, { scaleX: scale, scaleY: scale });
    }
    this.front.end();
  }

  private get chosen(): FillingId | null {
    return this.tutorial === null ? this.filling : this.tutorial.filling;
  }

  private drawStage(): void {
    const { pause } = this.layout;
    const height = Math.ceil(this.scale.gameSize.height / PIXEL_RATIO);
    this.base.put(
      "stage",
      VIEW_WIDTH,
      height,
      (ctx) => {
        ctx.translate(-VIEW_WIDTH / 2, -height / 2);
        drawStage(ctx, VIEW_WIDTH, height, pause.y + pause.h + 1, this.layout.seats[0]!.y + this.layout.seats[0]!.h - COUNTER_RISE + 3);
      },
      VIEW_WIDTH / 2,
      height / 2,
    );
  }

  private drawMorak(): void {
    const { banner } = this.layout;
    const r = (banner.h + 12) / (MORAK.bottom - MORAK.top);
    const mood = this.fx.morak;
    const hop = mood === "joy" && !this.fx.still ? Math.abs(Math.sin(this.clock * 9)) * 3 : 0;
    const h = (MORAK.bottom - MORAK.top) * r;
    this.base.put(
      `morak-${mood}`,
      MORAK.halfWidth * 2 * r + 4,
      h + 6,
      (ctx) => {
        ctx.translate(0, (-(MORAK.top + MORAK.bottom) / 2) * r);
        drawMorak(ctx, r, mood);
      },
      banner.x + MORAK_WIDTH / 2,
      banner.y + banner.h / 2 - 4 - hop,
    );
  }

  private drawSeats(): void {
    const { base, fx, layout, board, rules } = this;
    for (const { seat, customer, t } of fx.ghosts) {
      const r = layout.seats[seat];
      if (r) putCustomer(base, r, customer, false, { dx: fx.still ? 0 : -t * 26, dy: 0, alpha: 1 - t }, true);
    }
    layout.seats.forEach((r, i) => {
      const customer = board.seats[i];
      if (customer) putCustomer(base, r, customer, isNameLit(customer, rules), this.poseOf(customer));
    });
  }

  /** 들어올 때는 옆에서 걸어오고, 다 받으면 통통 뛴다 */
  private poseOf({ seatedFor, servedFor, gotUnder }: Customer): CustomerPose {
    // 튜토리얼의 손님은 처음부터 서 있다
    const enter = this.tutorial === null ? easeOut(seatedFor / ENTER_SEC) : 1;
    if (this.fx.still) return { dx: 0, dy: 0, alpha: enter };
    const bounce = servedFor !== null && !gotUnder ? Math.abs(Math.sin(servedFor * 8)) * 4 : 0;
    return { dx: (1 - enter) * 30, dy: -bounce, alpha: enter };
  }

  private drawTray(stacks: readonly (TrayStack | null)[]): void {
    const { base, layout } = this;
    putRack(base, layout.tray);
    layout.tray.forEach((r, i) => {
      const stack = stacks[i];
      if (!stack) return;
      if (stack.filling === this.trayPick) putOutline(base, r, COLOR.gold);
      putPile(base, r, stack.count, stack.worst, stack.filling);
    });
    const { trash } = layout;
    const on = this.trayPick !== null;
    base.put(`trash${on}`, trash.w + 12, trash.h + 12, (ctx) => drawTrash(ctx, trash.w, trash.h, on), trash.x + trash.w / 2, trash.y + trash.h / 2);
  }

  private drawFillings(): void {
    const { base, layout, open, chosen } = this;
    layout.fillings.forEach((r, i) => putFilling(base, r, open[i]!, open[i] === chosen));
  }

  /** 점수판과 정지 단추. 튜토리얼에서는 건너뛰기 단추만 둔다 */
  private drawTopRight(): void {
    const { base, layout } = this;
    const { pause, score } = layout;
    if (this.tutorial !== null) {
      putCard(base, inset(pause, 4), COLOR.gold);
      return;
    }
    putCard(base, inset(score, 1), COLOR.cream, 15);
    const size = pause.h - 6;
    base.put("pause", size + 12, size + 12, (ctx) => drawPauseButton(ctx, size), pause.x + pause.w / 2, pause.y + pause.h / 2);
  }
}

const inset = (r: Rect, by: number): Rect => ({ x: r.x + by, y: r.y + by, w: r.w - by * 2, h: r.h - by * 2 });
