import { artCanvas } from "/src/art/clay.ts";
import { drawBatter, drawBowl, drawMoldCell, drawSparkle, drawStampedBun } from "/src/art/food.ts";
import { BUN_COLOR } from "/src/art/palette.ts";
import { drawMorak, drawPerson, drawProp, lookOf } from "/src/art/people.ts";
import { drawHeart, drawTrash, drawUpgrade } from "/src/art/props.ts";
import { ALLEY_REGULARS } from "/src/core/orders.ts";

await document.fonts.load('20px "Jua"', "가");
const show = (w, h, draw) =>
  document.body.append(
    artCanvas("", w, h, (ctx) => {
      ctx.translate(w / 2, h / 2);
      draw(ctx);
    }),
  );
const br = () => document.body.append(document.createElement("br"));
const person = (look, mood, trait = null, pondering = false) =>
  show(118, 170, (ctx) => {
    ctx.translate(0, -6);
    drawPerson(ctx, 0.92, 90, { ...look, mood, trait, pondering });
  });
const moods = ["calm", "worried", "happy", "gloomy"];
for (let id = 0; id < 8; id++) person(lookOf(id, null, null), moods[id % 4]);
br();
for (const regular of ALLEY_REGULARS) person(lookOf(0, regular, null), "calm");
person(lookOf(0, { ...ALLEY_REGULARS[0], birthday: true }, null), "happy");
br();
["hasty", "fickle", "chatty"].forEach((trait, i) => ["calm", "worried"].forEach((mood) => person(lookOf(i + 1, null, trait), mood, trait, trait === "fickle")));
br();
for (const id of ["hasty", "fickle", "chatty", "tofu", "umbrella", "bread", "moon", "cat", "lighthouse"]) show(60, 64, (ctx) => drawProp(ctx, 1.1, id));
for (const mood of ["calm", "joy", "surprise", "gloomy"]) show(90, 96, (ctx) => drawMorak(ctx, 1.1, mood));
br();
const fillings = ["redbean", "custard", "sweetpotato", "mintchoco", "cheese", "secret"];
const grades = ["under", "light", "perfect", "burnt"];
fillings.forEach((filling, i) =>
  show(126, 126, (ctx) => {
    drawMoldCell(ctx, 124, 124, 112);
    drawStampedBun(ctx, 112, BUN_COLOR[grades[i % 4]], filling, i > 3 ? -1 : 1);
    if (i === 2) drawSparkle(ctx, 112);
  }),
);
show(126, 126, (ctx) => {
  drawMoldCell(ctx, 124, 124, 112);
  drawBatter(ctx, 112);
});
show(126, 126, (ctx) => drawMoldCell(ctx, 124, 124, 112));
br();
for (const filling of fillings) show(80, 70, (ctx) => drawBowl(ctx, 1.1, filling));
for (const id of ["fan", "wideTray", "thickMold"]) show(90, 90, (ctx) => drawUpgrade(ctx, 84, id));
for (const on of [true, false]) {
  show(70, 80, (ctx) => drawTrash(ctx, 58, 70, on));
  show(40, 40, (ctx) => drawHeart(ctx, 30, on));
}
document.title = "준비됨";
