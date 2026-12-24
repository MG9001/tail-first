import type { Avatar } from "../core/pack";
import { avatarShapes, type Shape } from "./avatarShapes";

const SVG = "http://www.w3.org/2000/svg";
const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

function node(tag: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, `${value}`);
  return element;
}

function shapeNode(shape: Shape): SVGElement {
  const paint: Record<string, string | number> =
    shape.line === undefined
      ? { fill: hex(shape.color) }
      : { fill: "none", stroke: hex(shape.color), "stroke-width": shape.line };
  switch (shape.kind) {
    case "circle":
      return node("circle", { cx: shape.x, cy: shape.y, r: shape.r, ...paint });
    case "rect":
      return node("rect", {
        x: shape.x, y: shape.y, width: shape.w, height: shape.h, rx: shape.radius, ...paint,
      });
    case "poly":
      return node("polygon", { points: shape.points.map((p) => p.join(",")).join(" "), ...paint });
  }
}

/** 수첩에 보일 단골의 얼굴. 영업 화면과 같은 도형을 쓴다. */
export function avatarSvg(avatar: Avatar): SVGElement {
  const { back, front } = avatarShapes(avatar);
  const svg = node("svg", { viewBox: "-1.5 -1.4 3 3.2", class: "avatar", "aria-hidden": "true" });
  svg.append(
    ...back.map(shapeNode),
    node("rect", { x: -1.1, y: 0.8, width: 2.2, height: 1.2, rx: 0.4, fill: "#a85e2a" }),
    node("circle", { cx: 0, cy: 0, r: 1, fill: "#f3cfa4" }),
    ...[-0.38, 0.38].flatMap((cx) => [
      node("circle", { cx, cy: -0.12, r: 0.23, fill: "#ffffff" }),
      node("circle", { cx, cy: -0.12, r: 0.12, fill: "#141c30" }),
    ]),
    node("rect", { x: -0.22, y: 0.37, width: 0.44, height: 0.1, fill: "#141c30" }),
    ...front.map(shapeNode),
  );
  return svg;
}
