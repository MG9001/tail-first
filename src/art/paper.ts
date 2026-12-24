import { css } from "./palette";

export type Ctx = CanvasRenderingContext2D;
export type Path = (ctx: Ctx) => void;

/** 같은 그림이 늘 같은 모양이 되도록 순서가 정해진 무작위 */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grain: HTMLCanvasElement | null = null;

/** 종이의 고운 결. 모든 조각에 같은 것을 쓴다 */
export function grainTile(): HTMLCanvasElement {
  if (grain !== null) return grain;
  const size = 128;
  grain = document.createElement("canvas");
  grain.width = grain.height = size;
  const ctx = grain.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  const rng = seeded(7);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = rng() < 0.5 ? 0 : 255;
    image.data.set([value, value, value, Math.floor(rng() * 24)], i);
  }
  ctx.putImageData(image, 0, 0);
  return grain;
}

const scaleOf = (ctx: Ctx): number => {
  const { a, b } = ctx.getTransform();
  return Math.hypot(a, b);
};

export interface PaperOptions {
  /** 바닥에서 떠 있는 높이(1px 단위). 0이면 그림자가 없다 */
  lift?: number;
  /** 잘린 종이의 밝은 가장자리 굵기 */
  edge?: number;
}

/** 색종이 한 장. 그림자, 종이 결, 밝은 가장자리를 함께 그린다. px은 지금 좌표에서 1px의 길이다. */
export function paper(ctx: Ctx, color: number, path: Path, px = 1, options: PaperOptions = {}): void {
  const { lift = 1.6, edge = 1 } = options;
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.save();
  if (lift > 0) {
    // 그림자의 길이는 좌표 변환을 따르지 않는다
    const scale = scaleOf(ctx) * px;
    ctx.shadowColor = "rgb(8 12 26 / 50%)";
    ctx.shadowBlur = lift * 1.6 * scale;
    ctx.shadowOffsetY = lift * scale;
  }
  ctx.fillStyle = css(color);
  ctx.fill();
  ctx.restore();

  ctx.clip();
  if (edge > 0) {
    ctx.lineWidth = edge * 2 * px;
    ctx.strokeStyle = "rgb(255 255 255 / 16%)";
    ctx.stroke();
  }
  ctx.scale(px / 2, px / 2);
  ctx.fillStyle = ctx.createPattern(grainTile(), "repeat")!;
  ctx.fill();
  ctx.restore();
}

export const circle = (x: number, y: number, r: number): Path => (ctx) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

export const ellipse = (x: number, y: number, rx: number, ry: number): Path => (ctx) => {
  ctx.moveTo(x + rx, y);
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
};

export const box = (x: number, y: number, w: number, h: number, radius: number | number[] = 0): Path => (ctx) =>
  roundRect(ctx, x, y, w, h, radius);

/** 조금 오래된 휴대폰에는 ctx.roundRect가 없다 */
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number | number[]): void {
  const limit = Math.min(w, h) / 2;
  const [tl = 0, tr = 0, br = 0, bl = 0] = (typeof radius === "number" ? Array(4).fill(radius) : radius).map(
    (r: number) => Math.max(0, Math.min(r, limit)),
  );
  ctx.moveTo(x + tl, y);
  ctx.arcTo(x + w, y, x + w, y + h, tr);
  ctx.arcTo(x + w, y + h, x, y + h, br);
  ctx.arcTo(x, y + h, x, y, bl);
  ctx.arcTo(x, y, x + w, y, tl);
  ctx.closePath();
}

export const poly = (...points: readonly (readonly [number, number])[]): Path => (ctx) => {
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
};

export const star = (x: number, y: number, radius: number): Path =>
  poly(
    ...Array.from({ length: 10 }, (_, i): [number, number] => {
      const length = i % 2 === 0 ? radius : radius * 0.48;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      return [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    }),
  );

export const heart = (x: number, y: number, s: number): Path => (ctx) => {
  ctx.moveTo(x, y + s * 0.46);
  ctx.bezierCurveTo(x - s * 0.75, y - s * 0.02, x - s * 0.45, y - s * 0.62, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 0.62, x + s * 0.75, y - s * 0.02, x, y + s * 0.46);
  ctx.closePath();
};

/** 펜으로 그은 선 */
export function stroke(ctx: Ctx, color: string, width: number, path: Path): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
  ctx.restore();
}

export function fill(ctx: Ctx, color: string, path: Path): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  path(ctx);
  ctx.fill();
}

export const FONT = '"Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** HTML 화면에 넣을 그림. 화면에 보이는 크기는 CSS가 정한다 */
export function artCanvas(className: string, w: number, h: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(ratio, ratio);
  draw(ctx);
  return canvas;
}
