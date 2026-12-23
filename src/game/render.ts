import { HEIGHT, POWERS, type Game, type Obstacle, type PowerKind } from "./engine";
import { ellipse, glow, hash, makeCanvas, sprite, stamp, TAU, type Ctx } from "./canvas";
import { SKINS, type SkinId } from "./skins";

export type Effect = { x: number; y: number; age: number; life: number; color: string; text?: string };

// The water fades between colors only a few shades apart, so flat bands one shade
// high look the same as a gradient and are far quicker to fill.
const WATER_BANDS = (() => {
  const stops = [[0, 11, 43, 58], [0.55, 13, 59, 73], [1, 10, 42, 56]];
  const bands: { y: number; color: string }[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    const t = y / HEIGHT;
    const [a, b] = t < stops[1][0] ? [stops[0], stops[1]] : [stops[1], stops[2]];
    const mix = (t - a[0]) / (b[0] - a[0]);
    const color = `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * mix)).join(", ")})`;
    if (bands[bands.length - 1]?.color !== color) bands.push({ y, color });
  }
  return bands;
})();

function drawWater(ctx: Ctx, game: Game, now: number) {
  // The banks cover everything else, so only the river needs filling. Each band runs
  // slightly under the next one to leave no gaps.
  WATER_BANDS.forEach(({ y, color }, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(-20, y, game.width + 40, (WATER_BANDS[i + 1]?.y ?? HEIGHT) - y + 1);
  });

  // Ripples share three shades, so all of them take three strokes instead of a hundred.
  ctx.lineCap = "round";
  ctx.lineWidth = 1.5;
  const row = 34;
  const first = Math.floor(-game.scroll / row) - 1;
  const columns = Math.ceil(game.width / 170);
  for (let shade = 0; shade < 3; shade++) {
    ctx.strokeStyle = `rgba(150, 215, 215, ${0.07 + shade * 0.035})`;
    ctx.beginPath();
    for (let i = 0; i < HEIGHT / row + 3; i++) {
      const n = first + i;
      const y = n * row + game.scroll;
      for (let j = 0; j < columns; j++) {
        const seed = n * 13 + j * 71;
        if (Math.floor(hash(seed + 5) * 3) !== shade) continue;
        const x = (j + hash(seed)) * 170 + Math.sin(now * 0.8 + seed) * 6;
        const length = 14 + hash(seed + 3) * 46;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + length / 2, y - 4, x + length, y);
      }
    }
    ctx.stroke();
  }
}

const BANK_ROWS = 40;
const BANK_OVERLAP = 16;

type Banks = { key: string; period: number; strips: { image: HTMLCanvasElement; x: number }[] };
let banks: Banks | null = null;

/** Paints the land and trees once, as two tall strips that repeat while the river scrolls. */
function paintBanks(game: Game, left: number, scale: number, key: string): Banks {
  const pixels = Math.round(BANK_ROWS * 40 * scale);
  const period = pixels / scale;
  const step = period / BANK_ROWS;
  const strips = [-1, 1].map((side) => {
    const width = left + BANK_OVERLAP;
    const { canvas, ctx } = makeCanvas(width * scale, pixels);
    const edge = side < 0 ? left : BANK_OVERLAP;
    const outer = side < 0 ? -10 : width + 10;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Rows wrap around, so the bottom of the strip meets its top.
    const wrap = (n: number) => (n + BANK_ROWS) % BANK_ROWS;
    for (const [inset, fill] of [[0, "#14493f"], [9, "#0c2a24"]] as const) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(outer, -step);
      for (let n = -1; n <= BANK_ROWS + 1; n++) ctx.lineTo(edge + side * (inset - 4 + hash(wrap(n) * 3 + side) * 14), n * step);
      ctx.lineTo(outer, period + step);
      ctx.fill();
    }
    for (let n = -2; n <= BANK_ROWS + 2; n++) {
      const seed = wrap(n) * 17 + side * 5;
      for (let d = 55; d < left; d += 62) {
        const s = hash(seed + d);
        if (s < 0.45) continue;
        const x = edge + side * (d + s * 24);
        ellipse(ctx, x, n * step, 24 + s * 16, 22 + s * 14, "#0f3a30");
        ellipse(ctx, x - 5, n * step - 6, 15 + s * 9, 13 + s * 8, "#17493c");
      }
    }
    return { image: canvas, x: side < 0 ? 0 : Math.round((left + game.width - BANK_OVERLAP) * scale) };
  });
  return { key, period, strips };
}

function drawBanks(ctx: Ctx, game: Game, left: number, now: number) {
  const scale = ctx.canvas.height / HEIGHT;
  const key = `${left}|${game.width}|${scale}`;
  if (banks?.key !== key) banks = paintBanks(game, left, scale, key);
  const { period, strips } = banks;
  // Copying whole pixels one to one is quick, stays sharp and hides the seam.
  const tall = strips[0].image.height;
  const shift = Math.round((game.scroll % period) * scale);
  const offset = shift / scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const { image, x } of strips) {
    ctx.drawImage(image, x, shift - tall);
    if (shift < ctx.canvas.height) ctx.drawImage(image, x, shift);
  }
  ctx.restore();

  const step = period / BANK_ROWS;
  ctx.strokeStyle = "#1f6152";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : game.width;
    for (let n = Math.floor(-offset / step) - 1; n * step + offset < HEIGHT + 40; n++) {
      const seed = ((n + BANK_ROWS * 2) % BANK_ROWS) * 17 + side * 5;
      if (hash(seed) <= 0.35) continue;
      const y = n * step + offset;
      for (let k = 0; k < 3; k++) {
        const x = edge + side * (10 + k * 5);
        const sway = Math.sin(now * 1.4 + seed + k) * 2;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - side * 2, y - 12, x - side * 7 + sway, y - 20 - hash(seed + k) * 12);
      }
    }
  }
  ctx.stroke();
}

function paintLantern(ctx: Ctx) {
  ctx.fillStyle = "#7a3414";
  ctx.fillRect(-14, 9, 28, 4);
  const paper = ctx.createLinearGradient(0, -14, 0, 10);
  paper.addColorStop(0, "#ff9a3d");
  paper.addColorStop(0.7, "#ffe08a");
  paper.addColorStop(1, "#fff4cf");
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(-11, -14, 22, 24, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(150, 62, 18, 0.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 9);
  ctx.stroke();
}

function drawLantern(ctx: Ctx, x: number, y: number, now: number, seed: number) {
  const bob = Math.sin(now * 2.2 + seed) * 2.5;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.42 + Math.sin(now * 7 + seed * 3) * 0.05;
  stamp(ctx, sprite("lantern light", 104, (c) => glow(c, 0, 0, 52, "#ff9d3c", 1)), x, y);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ellipse(ctx, x, y + 13, 19, 6, "rgba(4, 22, 30, 0.55)");
  ctx.drawImage(sprite("lantern", 32, paintLantern), x - 16, y + bob - 16, 32, 32);
}

function drawPowerSymbol(ctx: Ctx, kind: PowerKind) {
  ctx.strokeStyle = ctx.fillStyle = "#0b2330";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "shield") {
    ctx.moveTo(0, -11);
    ctx.lineTo(9, -7);
    ctx.quadraticCurveTo(9, 6, 0, 11);
    ctx.quadraticCurveTo(-9, 6, -9, -7);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "magnet") {
    ctx.lineWidth = 5.5;
    ctx.lineCap = "butt";
    ctx.moveTo(-7, -10);
    ctx.lineTo(-7, 1);
    ctx.arc(0, 1, 7, Math.PI, 0, true);
    ctx.lineTo(7, -10);
    ctx.stroke();
  } else if (kind === "slow") {
    ctx.moveTo(-7, -10);
    ctx.lineTo(7, -10);
    ctx.lineTo(-7, 10);
    ctx.lineTo(7, 10);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×2", 0, 1);
  }
}

function drawPower(ctx: Ctx, kind: PowerKind, x: number, y: number, now: number) {
  const { color } = POWERS[kind];
  const pulse = (now * 0.8) % 1;
  glow(ctx, x, y, 105, color, 0.55);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 1 - pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 26 + pulse * 34, 14 + pulse * 18, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ellipse(ctx, x, y + 21, 29, 8, "rgba(4, 22, 30, 0.55)");

  ctx.save();
  ctx.translate(x, y + Math.sin(now * 2.2) * 3.5);
  ctx.fillStyle = "#e8f4ef";
  ctx.fillRect(-22, 17, 44, 5);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-19, -20, 38, 38, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawPowerSymbol(ctx, kind);
  ctx.restore();
}

const ROCK_SHAPES = 10;

function paintRock(ctx: Ctx, shape: number) {
  for (const [scale, dx, dy, fill] of [[1, 0, 0, "#4c5d68"], [0.72, -0.12, -0.16, "#758892"], [0.36, -0.22, -0.3, "#a3b3b8"]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * TAU;
      const r = 34 * scale * (0.86 + hash(shape * 9 + i) * 0.18);
      ctx.lineTo(dx * 34 + Math.cos(angle) * r, dy * 34 + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawRocks(ctx: Ctx, rocks: Obstacle[], now: number) {
  ctx.strokeStyle = "rgba(190, 235, 235, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const o of rocks) {
    const rx = o.r + 5 + Math.sin(now * 3 + o.id) * 1.5;
    ctx.moveTo(o.x + rx, o.y + 4);
    ctx.ellipse(o.x, o.y + 4, rx, o.r + 2, 0, 0, TAU);
  }
  ctx.stroke();
  for (const o of rocks) {
    const shape = o.id % ROCK_SHAPES;
    const size = (o.r / 34) * 76;
    ctx.drawImage(sprite(`rock${shape}`, 76, (c) => paintRock(c, shape)), o.x - size / 2, o.y - size / 2, size, size);
  }
}

function drawLog(ctx: Ctx, o: Obstacle) {
  const w = o.hx + o.r;
  ctx.strokeStyle = "rgba(190, 235, 235, 0.35)";
  ctx.lineWidth = 2;
  const back = -Math.sign(o.vx);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(o.x + back * (w + 6), o.y - 8 + i * 8);
    ctx.lineTo(o.x + back * (w + 20 + (i % 2) * 10), o.y - 8 + i * 8);
    ctx.stroke();
  }
  ctx.fillStyle = "#6d4326";
  ctx.beginPath();
  ctx.roundRect(o.x - w, o.y - o.r, w * 2, o.r * 2, o.r);
  ctx.fill();
  ctx.fillStyle = "#96633a";
  ctx.beginPath();
  ctx.roundRect(o.x - w + 4, o.y - o.r + 2, w * 2 - 8, o.r * 0.8, 5);
  ctx.fill();
  ellipse(ctx, o.x + w - 9, o.y, 7, o.r - 2, "#d3a26c");
  ellipse(ctx, o.x + w - 9, o.y, 3.5, 5, "#96633a");
}

function paintWhirlpool(ctx: Ctx) {
  const dark = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
  dark.addColorStop(0, "#020d13");
  dark.addColorStop(0.3, "rgba(3, 19, 28, 0.85)");
  dark.addColorStop(1, "transparent");
  ctx.fillStyle = dark;
  ctx.fillRect(-100, -100, 200, 200);
  ctx.lineCap = "round";
  for (let arm = 0; arm < 4; arm++) {
    ctx.strokeStyle = `rgba(165, 230, 230, ${arm % 2 ? 0.3 : 0.55})`;
    ctx.lineWidth = arm % 2 ? 2 : 3;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const angle = (arm * TAU) / 4 + t * 3.6;
      const r = 88 - t * 70;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.stroke();
  }
}

function drawWhirlpool(ctx: Ctx, o: Obstacle, now: number) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate((now * 2.6) % TAU);
  ctx.drawImage(sprite("whirlpool", 204, paintWhirlpool), -102, -102, 204, 204);
  ctx.restore();
}

function drawCrocodile(ctx: Ctx, o: Obstacle, now: number) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(-o.vx * 0.0022);
  const wag = Math.sin(now * 7 + o.id) * 7;
  ctx.fillStyle = "#4f7d32";
  ctx.beginPath();
  ctx.moveTo(-9, -12);
  ctx.quadraticCurveTo(-4, -34, wag, -52);
  ctx.quadraticCurveTo(6, -32, 9, -12);
  ctx.fill();
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 14, -10, 7, 4, "#416a29", side * 0.6);
    ellipse(ctx, side * 14, 9, 7, 4, "#416a29", side * 0.6);
  }
  ellipse(ctx, 0, -2, 13, 21, "#5f9440");
  ctx.fillStyle = "#6fa84b";
  ctx.beginPath();
  ctx.moveTo(-11, 13);
  ctx.lineTo(-6, 38);
  ctx.quadraticCurveTo(0, 43, 6, 38);
  ctx.lineTo(11, 13);
  ctx.fill();
  ctx.fillStyle = "#39601f";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-4, -16 + i * 8);
    ctx.lineTo(0, -21 + i * 8);
    ctx.lineTo(4, -16 + i * 8);
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 7, 15, 4, 4, "#ffd84d");
    ellipse(ctx, side * 7, 16, 1.4, 3, "#1a1a0c");
    ellipse(ctx, side * 2.5, 37, 1.3, 1.3, "#2c4a18");
  }
  ctx.restore();
}

// Trails follow the boat at half its sideways swing, so they stay close to the river.
const TRAIL_BEND = 0.5;

// Where the boat has been, so each wake bends along the course it steered.
let track: { x: number; scroll: number }[] = [];

function follow(game: Game) {
  const { boat, scroll } = game;
  const newest = track[track.length - 1];
  if (newest && scroll < newest.scroll) track = [];
  if (!track.length || scroll - track[track.length - 1].scroll > 4) track.push({ x: boat.x, scroll });
  while (track.length > 2 && track[1].scroll < scroll - 170) track.shift();

  return (distance: number) => {
    const at = scroll - distance;
    let ahead = { x: boat.x, scroll };
    for (let i = track.length - 1; i >= 0; i--) {
      const point = track[i];
      if (point.scroll <= at) {
        const t = (at - point.scroll) / (ahead.scroll - point.scroll || 1);
        return (point.x + (ahead.x - point.x) * t - boat.x) * TRAIL_BEND;
      }
      ahead = point;
    }
    return (ahead.x - boat.x) * TRAIL_BEND;
  };
}

function drawBoat(ctx: Ctx, game: Game, skin: SkinId, now: number) {
  const { boat } = game;
  if (game.invulnerable > 0 && !game.over && Math.floor(now * 9) % 2) ctx.globalAlpha = 0.4;

  const motion = { now, turn: Math.max(-1, Math.min(1, boat.tilt / 0.35)), path: follow(game) };

  if (game.active.magnet > 0) {
    ctx.strokeStyle = POWERS.magnet.color;
    ctx.lineWidth = 2;
    const pull = 1 - ((now * 1.2) % 1);
    ctx.save();
    ctx.globalAlpha *= 0.5 * (1 - pull) + 0.1;
    ctx.beginPath();
    ctx.arc(boat.x, boat.y, 40 + pull * 90, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  glow(ctx, boat.x, boat.y - 24, 95, SKINS[skin].light, 0.35);
  ctx.save();
  ctx.translate(boat.x, boat.y);
  SKINS[skin].wake(ctx, motion);
  ctx.rotate(boat.tilt);
  SKINS[skin].draw(ctx, motion);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (game.shield) {
    ctx.strokeStyle = POWERS.shield.color;
    ctx.fillStyle = "rgba(125, 211, 252, 0.13)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(boat.x, boat.y, 34 + Math.sin(now * 3) * 1.5, 50, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

function drawEffect(ctx: Ctx, effect: Effect) {
  const t = effect.age / effect.life;
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = ctx.fillStyle = effect.color;
  if (effect.text) {
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(effect.text, effect.x, effect.y - 24 - t * 34);
  } else {
    ctx.lineWidth = 4 * (1 - t);
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, 18 + t * 60, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** `left` is the width of land to the left of the river, in game units. */
export function draw(ctx: Ctx, game: Game, effects: Effect[], left: number, viewWidth: number, skin: SkinId, now: number) {
  ctx.save();
  ctx.translate(left, 0);
  drawWater(ctx, game, now);
  for (const o of game.obstacles) if (o.kind === "whirlpool") drawWhirlpool(ctx, o, now);
  for (const l of game.lanterns) drawLantern(ctx, l.x, l.y, now, l.id);
  drawRocks(ctx, game.obstacles.filter((o) => o.kind === "rock"), now);
  for (const o of game.obstacles) if (o.kind === "log") drawLog(ctx, o);
  drawBanks(ctx, game, left, now);
  for (const o of game.obstacles) if (o.kind === "crocodile") drawCrocodile(ctx, o, now);
  for (const p of game.powerUps) drawPower(ctx, p.kind, p.x, p.y, now);
  if (!game.ambient) drawBoat(ctx, game, skin, now);
  for (const effect of effects) drawEffect(ctx, effect);
  if (game.slowmo > 0) {
    ctx.fillStyle = "rgba(150, 215, 255, 0.1)";
    ctx.fillRect(-left, 0, viewWidth, HEIGHT);
  }
  if (game.active.slow > 0) {
    ctx.fillStyle = "rgba(139, 122, 230, 0.12)";
    ctx.fillRect(-left, 0, viewWidth, HEIGHT);
  }
  ctx.restore();
}
