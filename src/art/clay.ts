import { css, mix } from "./palette";

export type Ctx = CanvasRenderingContext2D;
/** SVG의 path 문법으로 쓴 윤곽. 겹치는 조각 없이 하나의 바깥선이어야 음영이 바르다 */
export type Path = string;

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

/** 지금 좌표의 1이 실제 캔버스에서 차지하는 픽셀 수 */
const scaleOf = (ctx: Ctx): number => {
  const { a, b } = ctx.getTransform();
  return Math.hypot(a, b);
};

const NIGHT_SHADOW = "rgb(10 6 24 / 50%)";
const SHADE = 0x1c0f33;

export interface ClayOptions {
  /** 바닥에서 떠 있는 높이. 0이면 그림자가 없다 */
  lift?: number;
  /** 아래쪽 그늘이 지는 깊이 */
  depth?: number;
  /** 그늘의 색. 없으면 몸 색을 어둡게 한다 */
  shade?: number;
  /** 위쪽 가장자리에 받는 불빛의 세기(0~1) */
  shine?: number;
  /** 몸 안쪽에만 그리는 무늬. 음영보다 먼저 그려 함께 어두워진다 */
  inside?: (ctx: Ctx) => void;
}

/**
 * 도톰한 덩어리 하나. 아래에 그늘이 지고 위 가장자리에 불빛이 걸린다.
 * ctx.filter는 사파리에 없어서, 윤곽 바깥을 칠한 면의 그림자를 안쪽에 드리워 음영을 만든다.
 */
export function clay(ctx: Ctx, color: number, d: Path, options: ClayOptions = {}): void {
  const { lift = 2.6, depth = 5, shade = mix(color, SHADE, 0.42), shine = 0.36, inside } = options;
  const scale = scaleOf(ctx);
  const path = new Path2D(d);
  ctx.save();
  if (lift > 0) {
    ctx.save();
    ctx.shadowColor = NIGHT_SHADOW;
    ctx.shadowBlur = lift * 1.9 * scale;
    ctx.shadowOffsetY = lift * scale;
    ctx.fillStyle = css(color);
    ctx.fill(path);
    ctx.restore();
  }
  ctx.fillStyle = css(color);
  ctx.fill(path);
  ctx.clip(path);
  inside?.(ctx);
  const outside = new Path2D(`M-2000,-2000H2000V2000H-2000Z${d}`);
  const inner = (tint: string, x: number, y: number, blur: number): void => {
    ctx.save();
    ctx.shadowColor = tint;
    ctx.shadowOffsetX = x * scale;
    ctx.shadowOffsetY = y * scale;
    ctx.shadowBlur = blur * scale;
    ctx.fillStyle = tint;
    ctx.fill(outside, "evenodd");
    ctx.restore();
  };
  if (depth > 0) inner(css(shade), -depth * 0.35, -depth * 0.85, depth * 1.5);
  if (shine > 0) inner(`rgb(255 222 170 / ${Math.round(shine * 100)}%)`, 1.2, 1.8, 2.4);
  ctx.restore();
}

export const ellipse = (x: number, y: number, rx: number, ry = rx): Path =>
  `M${x - rx},${y}a${rx},${ry} 0 1,1 ${2 * rx},0a${rx},${ry} 0 1,1 ${-2 * rx},0Z`;

export function box(x: number, y: number, w: number, h: number, radius = 0): Path {
  const r = Math.max(Math.min(radius, w / 2, h / 2), 0);
  const corner = (dx: number, dy: number): string => `a${r},${r} 0 0 1 ${dx},${dy}`;
  return `M${x + r},${y}h${w - 2 * r}${corner(r, r)}v${h - 2 * r}${corner(-r, r)}h${-(w - 2 * r)}${corner(-r, -r)}v${-(h - 2 * r)}${corner(r, -r)}Z`;
}

export const poly = (...points: readonly (readonly [number, number])[]): Path =>
  `M${points.map(([x, y]) => `${x},${y}`).join("L")}Z`;

export const star = (x: number, y: number, radius: number): Path =>
  poly(
    ...Array.from({ length: 10 }, (_, i): [number, number] => {
      const length = i % 2 === 0 ? radius : radius * 0.5;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      return [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    }),
  );

/** 끝이 둥근 선 */
export function line(ctx: Ctx, color: string, width: number, d: Path): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

export function fill(ctx: Ctx, color: string, d: Path): void {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

/** 둘레로 빛이 번지는 면. 창문, 전구, 달에 쓴다 */
export function glow(ctx: Ctx, color: string, d: Path, blur: number): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * scaleOf(ctx);
  fill(ctx, color, d);
  ctx.restore();
}

/** 가운데가 밝고 가장자리로 갈수록 사라지는 둥근 불빛 */
export function light(ctx: Ctx, rgb: string, x: number, y: number, radius: number, alpha: number): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgb(${rgb} / ${alpha * 100}%)`);
  gradient.addColorStop(0.45, `rgb(${rgb} / ${alpha * 38}%)`);
  gradient.addColorStop(1, `rgb(${rgb} / 0%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** 옮기고, 키우고, 기울인 자리에 그린다 */
export function at(ctx: Ctx, x: number, y: number, draw: () => void, scale = 1, angle = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

/** 함께 넣은 주아 글꼴. 못 받으면 기기의 한글 글꼴로 보인다 */
export const FONT = '"Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** 가운데를 맞춘 글자 한 줄 */
export function word(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, maxWidth?: number): void {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y, maxWidth);
}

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
