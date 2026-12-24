import { artCanvas } from "../art/paper";
import { drawUpgrade } from "../art/props";
import { BALANCE } from "../config/balance";
import type { UpgradeId } from "../core/modes/score";
import type { SaveData } from "../storage/save";
import { buttonMaker, el, show } from "./dom";
import { warmth } from "./screens";

const { doneness, tray } = BALANCE;

const EFFECT: Record<UpgradeId, string> = {
  fan: "지금 익는 면이 딱 좋을 때 붕어빵이 반짝여요",
  wideTray: `진열대가 ${tray.initial}칸에서 ${tray.upgraded}칸으로 늘어요. 하드는 처음부터 ${BALANCE.hard.tray}칸이에요`,
  thickMold: `딱 좋은 시간이 ${doneness.perfectToUpgraded - doneness.perfectTo}초쯤 길어져 늦게 타요`,
};

export function showShop(p: {
  save: Pick<SaveData, "wallet" | "upgrades">;
  message: string | null;
  onBuy(id: UpgradeId): void;
  onClose(): void;
}): void {
  const { wallet, upgrades } = p.save;
  const make = buttonMaker();
  const list = el("ul", "goods");
  for (const { id, name, cost } of BALANCE.upgrades) {
    const item = el("li", "good");
    const text = el("div", "good-text");
    text.append(el("strong", "", name), el("span", "", EFFECT[id]));
    const top = el("div", "good-top");
    top.append(
      artCanvas("good-art", 72, 72, (ctx) => {
        ctx.translate(36, 36);
        drawUpgrade(ctx, 62, id);
      }),
      text,
    );
    item.append(top);
    if (upgrades.includes(id)) item.append(el("p", "good-owned", "샀어요. 다음 장사부터 늘 쓰여요"));
    else {
      const short = cost - wallet;
      const label = short > 0 ? `${warmth(cost)} (${warmth(short)} 모자라요)` : `${warmth(cost)}에 사기`;
      const buy = make("button button-secondary", label, () => p.onBuy(id));
      buy.disabled = short > 0;
      item.append(buy);
    }
    list.append(item);
  }
  show(
    "shop",
    "장비 가게",
    [
      ...(p.message === null ? [] : [el("p", "note warning", p.message)]),
      el("p", "lead", `지갑 ${warmth(wallet)}`),
      list,
    ],
    [{ label: "처음으로", kind: "small", onPress: p.onClose }],
    make,
  );
}
