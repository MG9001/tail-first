import type Phaser from "phaser";
import { BALANCE, type FillingId } from "../config/balance";
import { livesLeft } from "../core/modes/score";
import {
  inRegularBonus,
  type Customer,
  type ShiftEvent,
  type ShiftRules,
  type ShiftState,
} from "../core/shift";
import { fillingName } from "../core/pack";
import { COLOR } from "../art/palette";
import { FONT } from "../art/clay";
import { bubbleItems, countBadge, countLeft, livesNumber, putCard, putStamp, seatParts } from "./drawSell";
import type { Layer } from "./layer";
import { eventPopup, pickLane, type Banner } from "./messages";
import { PIXEL_RATIO } from "./pixelRatio";
import type { SellLayout, TrayStack } from "./sellLayout";
import type { Rect } from "./view";

type Text = Phaser.GameObjects.Text;

const LIGHT_TEXT = "#FFF1D6";
const DARK_TEXT = "#4A2A22";
const COMBO_TEXT = "#D9431F";

/** 안내 줄 왼쪽에 모락이가 서는 폭 */
export const MORAK_WIDTH = 46;
const BANNER_STAMP = 24;
const BANNER_GAP = 8;
const POPUP_LANES = 3;
const POPUP_LANE_HEIGHT = 27;

export interface HudView {
  readonly state: ShiftState;
  readonly rules: ShiftRules;
  readonly tutorial: boolean;
  readonly banner: Banner | null;
  readonly stacks: readonly (TrayStack | null)[];
  /** 버리기 통이 켜졌는지 */
  readonly trashOn: boolean;
  /** 고른 속재료의 순서. 없으면 -1 */
  readonly chosen: number;
  readonly comboScale: number;
}

interface Labels {
  lives: Text;
  score: Text;
  combo: Text;
  banner: Text;
  trayTotal: Text;
  trash: Text;
  seats: { name: Text; counts: Text[] }[];
  stacks: { count: Text; mixed: Text }[];
  fillings: Text[];
  pause: Text;
}

/** 이름표를 켤 때인지. 다 받은 뒤에는 끈다 */
export const isNameLit = (customer: Customer, rules: ShiftRules): boolean =>
  customer.servedFor === null && inRegularBonus(customer, rules);

/** 영업 화면의 글자와 잠깐 보이는 글. 글자는 배치가 바뀔 때만 새로 만든다. */
export class SellHud {
  private layout!: SellLayout;
  private labels: Labels | null = null;
  /** 떠 있는 글이 겹치지 않게 자리마다 줄을 나눠 쓴다 */
  private readonly lanes = new Map<string, ({ order: number; label: Text } | undefined)[]>();
  private popupCount = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    /** 큰 글씨 설정의 배율. 자리를 넘으면 자리에 맞춰 줄인다 */
    private readonly textScale: number,
    private readonly secretName?: string,
  ) {}

  relayout(layout: SellLayout, open: readonly FillingId[], tutorial: boolean): void {
    this.layout = layout;
    this.destroyLabels();
    const { score, trayLabel, banner, trash } = layout;
    this.labels = {
      lives: this.centered(livesNumber(layout.lives), 20),
      score: this.text(score.x + score.w / 2, score.y + score.h * 0.34, 25).setColor(DARK_TEXT),
      combo: this.text(score.x + score.w / 2, score.y + score.h * 0.76, 14).setColor(DARK_TEXT),
      banner: this.centered(banner, 17).setColor(DARK_TEXT),
      trayTotal: this.centered(trayLabel, 14),
      trash: this.text(trash.x + trash.w / 2, trash.y + trash.h * 0.81, 13, "버리기"),
      seats: layout.seats.map((r) => ({
        name: this.centered(seatParts(r).name, 14).setColor(DARK_TEXT),
        counts: Array.from({ length: BALANCE.customers.maxKindsPerOrder }, () =>
          this.text(0, 0, 18).setOrigin(0, 0.5).setColor(DARK_TEXT),
        ),
      })),
      stacks: layout.tray.map((r) => ({
        count: this.centered(countBadge(r), 14),
        mixed: this.text(r.x + r.w / 2, r.y + r.h - 9, 12).setStroke("#2A1A22", 4),
      })),
      pause: this.centered(layout.pause, 15, tutorial ? "건너뛰기" : "").setColor(DARK_TEXT),
      fillings: layout.fillings.map((r, i) => {
        const label = this.text(r.x + r.w / 2, r.y + r.h - (r.h < 60 ? 10 : 13), 15, fillingName(open[i]!, this.secretName));
        fit(label, r.w - 8);
        return label;
      }),
    };
    fit(this.labels.pause, layout.pause.w - 10);
    fit(this.labels.trash, trash.w - 6);
  }

  /** 바뀐 글자만 고친다(setText는 같은 글이면 그냥 돌아온다). 안내 줄의 바탕과 무늬도 놓는다. */
  update(layer: Layer, view: HudView): void {
    const { labels } = this;
    if (labels === null) return;
    const { state, rules, tutorial } = view;

    labels.lives.setText(tutorial ? "" : `${livesLeft(state, rules.lives)}`);
    labels.score.setText(tutorial ? "" : state.score.toLocaleString("ko-KR"));
    labels.combo.setText(tutorial ? "" : `콤보 ${state.combo}`);
    // 콤보 보너스가 붙기 시작하면 불빛 색이 된다
    colorText(labels.combo, state.combo >= BALANCE.combo[0].from ? COMBO_TEXT : DARK_TEXT);
    fit(labels.score, this.layout.score.w - 12);
    labels.combo.setScale(view.comboScale);
    labels.fillings.forEach((label, i) => colorText(label, i === view.chosen ? DARK_TEXT : LIGHT_TEXT));
    labels.trayTotal.setText(`진열대 ${state.tray.length}/${rules.trayCapacity}`);
    colorText(labels.trash, view.trashOn ? DARK_TEXT : LIGHT_TEXT);

    labels.stacks.forEach(({ count, mixed }, i) => {
      const stack = view.stacks[i];
      count.setText(stack ? `${stack.count}` : "");
      fit(count, 15);
      mixed.setText(stack?.mixed ? "섞임" : "");
    });
    labels.seats.forEach(({ name, counts }, i) => {
      const customer = state.seats[i] ?? null;
      name.setText(customer?.regular?.name ?? "");
      name.setX(this.layout.seats[i]!.x + this.layout.seats[i]!.w / 2 + 6);
      fit(name, this.layout.seats[i]!.w - 40);

      const waiting = customer !== null && customer.servedFor === null;
      const items = waiting ? bubbleItems(this.layout.seats[i]!, customer.remaining) : [];
      counts.forEach((label, n) => {
        const item = items[n];
        label.setText(item ? `${item.count}` : "");
        if (!item) return;
        label.setPosition(countLeft(item), item.y);
        fit(label, item.countWidth);
      });
    });
    this.updateBanner(layer, labels.banner, view.banner);
  }

  /** 일마다 하나씩 띄운다. 손님이 이미 바뀌었을 수 있어 자리에 맞춘다. */
  popups(events: readonly ShiftEvent[]): void {
    for (const event of events) {
      const popup = eventPopup(event);
      const r = popup && this.layout[popup.place][popup.index];
      if (popup && r) this.popup(popup.text, r, `${popup.place}${popup.index}`);
    }
  }

  private popup(value: string, r: Rect, place: string): void {
    const lanes = this.lanes.get(place) ?? Array.from({ length: POPUP_LANES }, () => undefined);
    this.lanes.set(place, lanes);
    const lane = pickLane(lanes.map((popup) => popup?.order));
    const old = lanes[lane]?.label;
    if (old) {
      this.scene.tweens.killTweensOf(old);
      old.destroy();
    }

    const y = r.y + r.h * 0.72 - lane * POPUP_LANE_HEIGHT;
    const label = this.text(r.x + r.w / 2, y, 18, value).setDepth(2);
    label.setStroke("#2A1A22", 6);
    fit(label, r.w);
    lanes[lane] = { order: this.popupCount++, label };
    // 제자리에서 흐려진다. 움직이면 늦게 뜬 다른 줄의 글과 겹친다
    this.scene.tweens.add({
      targets: label,
      alpha: 0,
      delay: 450,
      duration: 600,
      onComplete: () => {
        lanes[lane] = undefined;
        label.destroy();
      },
    });
  }

  private updateBanner(layer: Layer, label: Text, banner: Banner | null): void {
    const { banner: whole } = this.layout;
    const r = { ...whole, x: whole.x + MORAK_WIDTH, w: whole.w - MORAK_WIDTH };
    label.setText(banner?.text ?? "");
    if (banner === null) return;

    putCard(layer, r, COLOR.cream, 15);
    const stampWidth = banner.filling === null ? 0 : BANNER_STAMP + BANNER_GAP;
    fit(label, r.w - 12 - stampWidth);
    label.setX(r.x + (r.w + stampWidth) / 2);
    if (banner.filling !== null) {
      const left = label.x - label.displayWidth / 2;
      putStamp(layer, left - BANNER_GAP - BANNER_STAMP * 0.5, r.y + r.h / 2, BANNER_STAMP, banner.filling);
    }
  }

  private destroyLabels(): void {
    if (this.labels === null) return;
    const { seats, stacks, fillings, ...single } = this.labels;
    const all = [
      ...Object.values(single),
      ...fillings,
      ...seats.flatMap(({ name, counts }) => [name, ...counts]),
      ...stacks.flatMap(({ count, mixed }) => [count, mixed]),
    ];
    all.forEach((label) => label.destroy());
    this.labels = null;
  }

  private text(x: number, y: number, size: number, value = ""): Text {
    return this.scene.add
      .text(x, y, value, {
        fontFamily: FONT,
        fontSize: `${Math.round(size * this.textScale)}px`,
        fontStyle: "bold",
        color: LIGHT_TEXT,
        align: "center",
        resolution: PIXEL_RATIO,
      })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private centered(r: Rect, size: number, value?: string): Text {
    return this.text(r.x + r.w / 2, r.y + r.h / 2, size, value);
  }
}

/** 폭을 넘으면 줄인다. */
function fit(label: Text, width: number): void {
  label.setScale(Math.min(1, width / Math.max(label.width, 1)));
}

/** setColor는 같은 색이어도 글자를 다시 그리므로 바뀔 때만 부른다. */
function colorText(label: Text, color: string): void {
  if (label.style.color !== color) label.setColor(color);
}
