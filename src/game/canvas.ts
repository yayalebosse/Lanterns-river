export type Ctx = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;

/** Stable pseudo-random value from 0 to 1. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return { canvas, ctx: canvas.getContext("2d")! };
}

const GLOW_SIZE = 128;
const glows = new Map<string, HTMLCanvasElement>();

/** Soft light. Each color is painted once and then reused, which is far cheaper than a new gradient per frame. */
export function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number) {
  let image = glows.get(color);
  if (!image) {
    const { canvas, ctx: paint } = makeCanvas(GLOW_SIZE, GLOW_SIZE);
    const half = GLOW_SIZE / 2;
    const gradient = paint.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
    glows.set(color, canvas);
    image = canvas;
  }
  const { globalAlpha, globalCompositeOperation } = ctx;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = globalAlpha * Math.min(1, Math.max(0, alpha));
  ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = globalAlpha;
  ctx.globalCompositeOperation = globalCompositeOperation;
}

let spriteScale = 1;
const sprites = new Map<string, HTMLCanvasElement>();

/** Sprites are painted at screen resolution, so they are redone when that changes. */
export function setSpriteScale(scale: number) {
  if (scale === spriteScale) return;
  spriteScale = scale;
  sprites.clear();
}

/** An image `size` units square, painted once around 0,0 and reused after that. */
export function sprite(key: string, size: number, paint: (ctx: Ctx) => void) {
  let image = sprites.get(key);
  if (!image) {
    const made = makeCanvas(size * spriteScale, size * spriteScale);
    const scale = made.canvas.width / size;
    made.ctx.setTransform(scale, 0, 0, scale, made.canvas.width / 2, made.canvas.height / 2);
    paint(made.ctx);
    sprites.set(key, made.canvas);
    image = made.canvas;
  }
  return image;
}

/** Draws a sprite pixel for pixel, without resizing it. Much quicker for large soft images. */
export function stamp(ctx: Ctx, image: HTMLCanvasElement, x: number, y: number) {
  const { a, d, e, f } = ctx.getTransform();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(image, Math.round(x * a + e - image.width / 2), Math.round(y * d + f - image.height / 2));
  ctx.restore();
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fill();
}
