import type Phaser from "phaser";
import type { Ctx } from "../art/paper";
import { PIXEL_RATIO } from "./pixelRatio";

export interface Pose {
  scaleX?: number;
  scaleY?: number;
  /** 라디안 */
  angle?: number;
  alpha?: number;
}

/**
 * 매 프레임 놓을 그림을 순서대로 말하면, 처음 보는 그림만 한 번 그려 두고 그 뒤로는 옮기기만 한다.
 * 뒤에 놓은 것이 앞에 보인다.
 */
export class Layer {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly keys: string[] = [];
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  begin(): void {
    this.used = 0;
  }

  /** (x, y)가 그림의 가운데다. draw도 가운데가 (0, 0)인 좌표로 그린다. w와 h에는 그림자 자리까지 넣는다 */
  put(name: string, w: number, h: number, draw: (ctx: Ctx) => void, x: number, y: number, pose?: Pose): void {
    const key = `art:${name}:${w.toFixed(1)}x${h.toFixed(1)}`;
    this.bake(key, w, h, draw);
    let image = this.images[this.used];
    if (image === undefined) {
      image = this.scene.add.image(0, 0, key).setDepth(this.depth);
      this.images.push(image);
      this.keys.push(key);
    } else if (this.keys[this.used] !== key) {
      image.setTexture(key);
      this.keys[this.used] = key;
    }
    this.used++;
    image
      .setVisible(true)
      .setPosition(x, y)
      .setScale((pose?.scaleX ?? 1) / PIXEL_RATIO, (pose?.scaleY ?? 1) / PIXEL_RATIO)
      .setRotation(pose?.angle ?? 0)
      .setAlpha(pose?.alpha ?? 1);
  }

  end(): void {
    for (let i = this.used; i < this.images.length; i++) this.images[i]!.setVisible(false);
  }

  /** 놓았던 그림을 모두 치운다. 그림(텍스처)을 버리기 전에 부른다 */
  reset(): void {
    this.images.forEach((image) => image.destroy());
    this.images.length = 0;
    this.keys.length = 0;
    this.used = 0;
  }

  private bake(key: string, w: number, h: number, draw: (ctx: Ctx) => void): void {
    const { textures } = this.scene;
    if (textures.exists(key)) return;
    const texture = textures.createCanvas(key, Math.ceil(w * PIXEL_RATIO), Math.ceil(h * PIXEL_RATIO));
    if (texture === null) return;
    const ctx = texture.getContext();
    ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
    ctx.translate(w / 2, h / 2);
    draw(ctx);
    texture.refresh();
  }
}

/** 장면이 끝나면 손님 얼굴처럼 쌓인 그림을 버린다 */
export function clearArt(scene: Phaser.Scene): void {
  for (const key of scene.textures.getTextureKeys()) {
    if (key.startsWith("art:")) scene.textures.remove(key);
  }
}
