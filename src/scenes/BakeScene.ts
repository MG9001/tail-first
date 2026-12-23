import Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import {
  advance,
  clampDelta,
  createMold,
  fill,
  flip,
  isTapGuarded,
  pour,
  takeOut,
  type Bun,
  type Grade,
  type Mold,
} from "../core/baking";
import { COLOR, bakeColor, bun, gradedBun, panel, stamp } from "./draw";
import { MODES, VIEW_WIDTH, contains, createLayout, type Layout, type Rect } from "./view";
import { PIXEL_RATIO } from "./pixelRatio";

/** 시험판에서는 익는 속도를 비교하려고 모든 속재료를 처음부터 연다. */
const FILLINGS = BALANCE.fillings;
const PERFECT_TO = BALANCE.doneness.perfectTo;
const GRADE_LABEL: Record<Grade, string> = {
  under: "덜 익음",
  light: "조금 일러요",
  perfect: "딱 좋음!",
  burnt: "탔어요",
};

export class BakeScene extends Phaser.Scene {
  private modeIndex = 0;
  private molds: Mold[] = [];
  private tray: Bun[] = [];
  private filling: FillingId = FILLINGS[0]!.id;
  private layout!: Layout;
  private g!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private hint!: Phaser.GameObjects.Text;

  constructor() {
    super("bake");
  }

  create(): void {
    this.g = this.add.graphics();
    this.hint = this.text(VIEW_WIDTH / 2, 0, "", 17);
    this.reset(0);

    this.input.on("pointerdown", this.onDown, this);
    this.scale.on("resize", this.relayout, this);
    this.events.once("shutdown", () => this.scale.off("resize", this.relayout, this));
  }

  override update(): void {
    // Phaser의 보정된 delta 대신 실제 경과 시간을 쓴다.
    const deltaSec = clampDelta(this.game.loop.rawDelta / 1000);
    this.molds = this.molds.map((mold) => advance(mold, deltaSec, this.mode.heatRate));
    this.draw();
  }

  private get mode() {
    return MODES[this.modeIndex]!;
  }

  private reset(modeIndex: number): void {
    this.modeIndex = modeIndex;
    this.molds = Array.from({ length: this.mode.columns * this.mode.rows }, createMold);
    this.tray = [];
    this.hint.setText("빈 틀을 눌러 반죽을 부어요");
    this.relayout();
  }

  private relayout(): void {
    const height = this.scale.gameSize.height / PIXEL_RATIO;
    this.cameras.main.setZoom(PIXEL_RATIO).centerOn(VIEW_WIDTH / 2, height / 2);
    this.layout = createLayout(height, this.mode, FILLINGS.length);
    this.hint.setY(this.layout.hintY);

    this.labels.forEach((label) => label.destroy());
    this.labels = [
      ...this.layout.modes.map((r, i) => this.centered(r, MODES[i]!.label)),
      ...this.layout.fillings.map((r, i) =>
        this.text(r.x + r.w / 2, r.y + r.h - 13, FILLINGS[i]!.name, 13),
      ),
      this.centered(this.layout.clear, "비우기", 15),
    ];
  }

  private text(x: number, y: number, value: string, size: number): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, value, {
        fontFamily: '"Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
        fontSize: `${size}px`,
        fontStyle: "bold",
        color: "#FFF3DC",
        align: "center",
        resolution: PIXEL_RATIO,
      })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private centered(r: Rect, value: string, size = 16): Phaser.GameObjects.Text {
    return this.text(r.x + r.w / 2, r.y + r.h / 2, value, size);
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    const { worldX: x, worldY: y } = pointer;
    const modeIndex = this.layout.modes.findIndex((r) => contains(r, x, y));
    if (modeIndex >= 0) return this.reset(modeIndex);

    const fillingIndex = this.layout.fillings.findIndex((r) => contains(r, x, y));
    if (fillingIndex >= 0) {
      this.filling = FILLINGS[fillingIndex]!.id;
      return;
    }
    if (contains(this.layout.clear, x, y)) {
      this.tray = [];
      return;
    }

    const mold = this.layout.molds.findIndex((r) => contains(r, x, y));
    if (mold >= 0) this.tap(mold);
  }

  private tap(index: number): void {
    const mold = this.molds[index]!;
    if (isTapGuarded(mold)) return;
    if (mold.phase === "empty") {
      this.molds[index] = pour(mold);
      this.hint.setText("속재료를 고르고 틀을 눌러요");
    } else if (mold.phase === "battered") {
      this.molds[index] = fill(mold, this.filling);
      this.hint.setText("갈색이 되면 눌러서 뒤집어요");
    } else if (mold.phase === "cookingFront") {
      this.molds[index] = flip(mold);
      this.hint.setText("뒷면도 갈색이 되면 눌러서 꺼내요");
    } else {
      const result = takeOut(mold, this.tray.length, this.mode.tray, PERFECT_TO);
      this.molds[index] = result.mold;
      if (result.kind === "tray") {
        this.tray.push(result.bun);
        this.popup(index, result.bun.grade);
      } else if (result.kind === "burnt") {
        this.popup(index, "burnt");
      } else {
        this.hint.setText("진열대가 가득 찼어요");
      }
    }
  }

  private popup(index: number, grade: Grade): void {
    const r = this.layout.molds[index]!;
    const label = this.centered(r, GRADE_LABEL[grade], 20).setDepth(2);
    label.setStroke("#1F2A44", 6);
    this.tweens.add({
      targets: label,
      y: r.y + 8,
      alpha: 0,
      delay: 250,
      duration: 650,
      onComplete: () => label.destroy(),
    });
  }

  private draw(): void {
    const g = this.g.clear();
    this.layout.modes.forEach((r, i) => panel(g, r, i === this.modeIndex ? COLOR.brown : COLOR.panel));
    this.layout.molds.forEach((r, i) => this.drawMold(r, this.molds[i]!));

    panel(g, this.layout.tray, COLOR.iron);
    this.layout.traySlots.forEach((r, i) => {
      const x = r.x + r.w / 2;
      const y = r.y + r.h / 2;
      const item = this.tray[i];
      const width = Math.min(r.w - 4, (r.h - 4) * 1.8);
      if (item) gradedBun(g, x, y, width, item.grade, item.filling);
      else g.fillStyle(COLOR.ironDark, 0.3).fillEllipse(x, y, width * 0.8, width * 0.45);
    });

    this.layout.fillings.forEach((r, i) => {
      const { id } = FILLINGS[i]!;
      panel(g, r, COLOR.panel);
      if (id === this.filling) {
        g.lineStyle(4, COLOR.light).strokeRoundedRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10);
      }
      stamp(g, r.x + r.w / 2, r.y + 23, 26, id);
    });
    panel(g, this.layout.clear, COLOR.panel);
  }

  private drawMold(r: Rect, mold: Mold): void {
    const g = this.g;
    const x = r.x + r.w / 2;
    const y = r.y + r.h / 2;
    const width = Math.min(r.w * 0.86, r.h * 1.45);

    panel(g, r, COLOR.iron);
    if (mold.phase === "empty") {
      bun(g, x, y, width, COLOR.panel);
      return;
    }
    if (mold.phase === "battered") {
      bun(g, x, y, width, COLOR.cream);
      return;
    }

    // 지금 익는 면을 크게 보여 준다. 뒤집으면 좌우가 바뀌고, 먼저 익힌 앞면 색은 아래 테두리로 남는다.
    const flipped = mold.phase === "cookingBack";
    const facing = flipped ? -1 : 1;
    if (flipped) bun(g, x, y + width * 0.07, width, bakeColor(mold.front, PERFECT_TO), facing);
    bun(g, x, y, width, bakeColor(flipped ? mold.back : mold.front, PERFECT_TO), facing);
    stamp(g, x - width * 0.06 * facing, y, width * 0.24, mold.filling!);
  }
}
