import { ellipse, glow, hash, TAU, type Ctx } from "./canvas";

// Skins only change how the boat looks. Every boat has the same speed and hit area.

export type SkinId = "classic" | "duck" | "swan" | "viking" | "shark" | "pirate" | "ghost" | "dragon" | "phoenix" | "kraken";
export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";

type Skin = {
  name: string;
  rarity: Rarity;
  /** Cost in saved points. */
  price: number;
  /** Light the boat casts on the water. */
  light: string;
  /** What the boat leaves on the water. Drawn under it. */
  wake: (ctx: Ctx, motion: Motion) => void;
  /** Draws the boat around 0,0 with its bow pointing up. */
  draw: (ctx: Ctx, motion: Motion) => void;
};

export type Motion = {
  now: number;
  /** -1 while steering hard left, 1 hard right. */
  turn: number;
  /** Sideways position of the boat's past course, `distance` units behind it. */
  path: (distance: number) => number;
};

/** Position inside a repeating move, from 0 to 1. */
const cycle = (now: number, seconds: number, offset = 0) => (now / seconds + offset) % 1;

/** Rises and falls once during the first `share` of a cycle, then rests at 0. */
const burst = (t: number, share: number) => (t < share ? Math.sin((t / share) * Math.PI) : 0);

/** Two foam lines spreading out behind the boat. */
function foam(ctx: Ctx, { now, path }: Motion, length: number, spread: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const y = 18 + t * length;
      const x = path(y) + side * (9 + t * spread + Math.sin(now * 5 - t * 5) * 1.5 * t);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
  }
  ctx.stroke();
}

/** Things that float away along the course: calls `paint` with a position and an age from 0 to 1. */
function drift({ now, path }: Motion, count: number, seconds: number, from: number, length: number, paint: (x: number, y: number, age: number, i: number) => void) {
  for (let i = 0; i < count; i++) {
    const age = cycle(now, seconds, i / count);
    const y = from + age * length;
    paint(path(y), y, age, i);
  }
}

/** A tapering band that waves along the course, and keeps its width through sharp turns. */
function ribbon(ctx: Ctx, { now, path }: Motion, from: number, length: number, width: number, fill: string, sway: number, phase = 0) {
  const steps = 14;
  const middle = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const y = from + t * length;
    return { x: path(y) + Math.sin(now * 6 - t * 7 + phase) * sway * t, y };
  });
  const edge = (i: number, side: number) => {
    const before = middle[Math.max(0, i - 1)];
    const after = middle[Math.min(steps, i + 1)];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const ragged = 1 + Math.sin(now * 11 - i * 1.9 + side + phase) * 0.16;
    const reach = (side * width * (1 - i / steps) * ragged) / Math.hypot(dx, dy);
    ctx.lineTo(middle[i].x + dy * reach, middle[i].y - dx * reach);
  };
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) edge(i, -1);
  for (let i = steps; i >= 0; i--) edge(i, 1);
  ctx.fill();
}

export const RARITY_COLORS: Record<Rarity, string> = {
  Common: "#c3d3d6",
  Rare: "#7dd3fc",
  Epic: "#e0a3ff",
  Legendary: "#ffd24a",
};

function hull(ctx: Ctx, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(w * 1.2, -h * 0.45, w * 1.1, h * 0.6, w * 0.55, h);
  ctx.lineTo(-w * 0.55, h);
  ctx.bezierCurveTo(-w * 1.1, h * 0.6, -w * 1.2, -h * 0.45, 0, -h);
  ctx.fill();
}

function polygon(ctx: Ctx, fill: string, points: [number, number][]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function wakeClassic(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 42, 12, "rgba(190, 235, 235, 0.3)");
}

/** Rocks gently while its lamp flickers. */
function drawClassic(ctx: Ctx, { now }: Motion) {
  ctx.rotate(Math.sin(now * 1.7) * 0.035);
  hull(ctx, 16, 38, "#c2502f");
  hull(ctx, 11.5, 31, "#5a2616");
  ctx.fillStyle = "#e9b872";
  ctx.beginPath();
  ctx.roundRect(-12, -6, 24, 25, 6);
  ctx.fill();
  ctx.strokeStyle = "#ad7434";
  ctx.lineWidth = 1.5;
  for (let y = 0; y < 18; y += 6) {
    ctx.beginPath();
    ctx.moveTo(-11, y);
    ctx.lineTo(11, y);
    ctx.stroke();
  }
  ellipse(ctx, 0, -20, 5, 5, "#fff1c2");
  glow(ctx, 0, -20, 20, "#ffc65c", 0.55 + Math.sin(now * 9) * 0.1 + Math.sin(now * 23) * 0.08);
}

function wakeSwan(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 46, 16, "rgba(220, 240, 255, 0.4)");
  // Loose feathers rock from side to side as they float off
  drift(motion, 5, 3.6, 26, 95, (x, y, age, i) => {
    const swing = Math.sin(motion.now * 2.4 + i * 2);
    ellipse(ctx, x + (hash(i) - 0.5) * 46 + swing * 5, y, 2, 5.5, `rgba(255, 255, 255, ${0.85 * (1 - age)})`, 0.7 + swing * 0.7);
  });
}

/** Opens its wings every few seconds and beats them. */
function drawSwan(ctx: Ctx, { now, turn }: Motion) {
  const open = burst(cycle(now, 3.6), 0.45);
  const flap = Math.sin(now * 2.4) * 0.06 - open * (0.6 + Math.sin(now * 13) * 0.24);
  polygon(ctx, "#dfe9f2", [[-9, 24], [0, 42], [9, 24]]);
  ellipse(ctx, 0, 8, 17, 25, "#f7fbff");
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(flap);
    ellipse(ctx, 14, 11, 8, 22, "#c9d8e6", -0.16);
    ellipse(ctx, 13, 8, 7, 19, "#ffffff", -0.16);
    ctx.strokeStyle = "#b9cbdb";
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(10, 10 + i * 6);
      ctx.quadraticCurveTo(14, 15 + i * 6, 19, 14 + i * 6);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = "#e5678a";
  ctx.beginPath();
  ctx.roundRect(-7, 0, 14, 17, 5);
  ctx.fill();
  ctx.fillStyle = "#ffa9bf";
  ctx.beginPath();
  ctx.roundRect(-5, 2, 10, 6, 3);
  ctx.fill();
  // A long S-shaped neck ends in a small head turned to one side.
  const sway = Math.sin(now * 1.6) * 2 + turn * 6;
  ctx.lineCap = "round";
  for (const [width, color] of [[9.5, "#c9d8e6"], [7, "#ffffff"]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.bezierCurveTo(13, -22, -15 + sway, -30, -5 + sway, -45);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-3 + sway, -47);
  ctx.rotate(0.75);
  ellipse(ctx, 0, 0, 5.5, 7, "#ffffff");
  polygon(ctx, "#1b2730", [[-4, -4], [0, -9], [4, -4], [0, -2]]);
  polygon(ctx, "#ff8a2b", [[-3, -7], [-1.6, -16], [1.6, -16], [3, -7]]);
  for (const side of [-1, 1]) ellipse(ctx, side * 3.6, -1.5, 1.2, 1.4, "#1b2730");
  ctx.restore();
}

function wakePirate(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 56, 18, "rgba(205, 238, 240, 0.45)");
  foam(ctx, motion, 36, 6, "rgba(205, 238, 240, 0.3)");
  // Lantern light from the stern dances on the water
  drift(motion, 6, 2.2, 38, 80, (x, y, age, i) => {
    glow(ctx, x + Math.sin(motion.now * 3 + i * 2) * 9, y, 9 + age * 6, "#ffb347", 0.6 * (1 - age));
  });
}

/** Fires a rolling broadside from each side in turn, and kicks from the recoil. */
function drawPirate(ctx: Ctx, { now }: Motion) {
  const volleys = [-1, 1].map((side) => ({ side, t: cycle(now, 3.4, side < 0 ? 0 : 0.5) }));
  for (const { side, t } of volleys) ctx.translate(-side * burst(t, 0.16) * 3.5, 0);
  ctx.rotate(Math.sin(now * 1.5) * 0.03);
  for (const { side, t } of volleys) {
    [-4, 9, 22].forEach((y, i) => {
      const shot = (t - i * 0.045) / 0.3;
      const firing = shot > 0 && shot < 1;
      const kick = firing ? Math.max(0, 1 - shot * 4) * 5 : 0;
      ctx.fillStyle = "#1c2024";
      ctx.fillRect(side < 0 ? -25 + kick : 13 - kick, y - 2.5, 12, 5);
      ctx.fillStyle = "#59636b";
      ctx.fillRect(side < 0 ? -26 + kick : 23 - kick, y - 3.5, 3, 7);
      if (!firing) return;
      for (let puff = 0; puff < 3; puff++) {
        const size = 3 + shot * (9 - puff * 2);
        ellipse(ctx, side * (29 + shot * (8 + puff * 11)), y - shot * 5 + (puff - 1) * 3, size, size, `rgba(225, 228, 230, ${0.55 * (1 - shot)})`);
      }
      if (shot < 0.3) {
        glow(ctx, side * 31, y, 24, "#ffb02e", 1 - shot * 3);
        polygon(ctx, "#fff0a8", [[side * 26, y - 4], [side * 42, y], [side * 26, y + 4]]);
      }
      ellipse(ctx, side * (28 + shot * 48), y, 3, 3, `rgba(20, 24, 28, ${Math.min(1, 3 - shot * 3)})`);
    });
  }
  ctx.strokeStyle = "#d9a53a";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(0, -52);
  ctx.stroke();
  hull(ctx, 20, 43, "#d9a53a");
  hull(ctx, 18, 40, "#4a2513");
  hull(ctx, 14, 34, "#9a6232");
  ctx.strokeStyle = "#6e4320";
  ctx.lineWidth = 1.2;
  for (const x of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.moveTo(x, -14);
    ctx.lineTo(x, 33);
    ctx.stroke();
  }
  ctx.fillStyle = "#6b1f1f";
  ctx.fillRect(-10, 28, 20, 9);
  ellipse(ctx, 0, 33, 3, 3, "#ffe08a");
  glow(ctx, 0, 33, 16, "#ffb347", 0.7 + Math.sin(now * 11) * 0.15);

  // Black sails swell and settle with the wind.
  const swell = 5 + Math.sin(now * 2.6) * 2.2;
  const sail = (y: number, w: number, h: number) => {
    ctx.fillStyle = "#14171b";
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.quadraticCurveTo(0, y - swell * 2, w, y);
    ctx.lineTo(w - 3, y + h);
    ctx.quadraticCurveTo(0, y + h - swell, -w + 3, y + h);
    ctx.fill();
    ctx.strokeStyle = "#c98f45";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-w - 1, y + h);
    ctx.lineTo(w + 1, y + h);
    ctx.stroke();
  };
  sail(14, 19, 8);
  sail(-16, 27, 20);

  ctx.strokeStyle = "#f3efe2";
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-9 * side, -14);
    ctx.lineTo(9 * side, -2);
    ctx.stroke();
  }
  ellipse(ctx, 0, -11, 6.5, 6, "#f3efe2");
  ctx.fillStyle = "#f3efe2";
  ctx.fillRect(-3.5, -7, 7, 5);
  for (const side of [-1, 1]) ellipse(ctx, side * 2.6, -10.5, 1.8, 2, "#14171b");
  ctx.fillStyle = "#14171b";
  ctx.fillRect(-0.5, -5, 1, 3);
}

function wakeDragon(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 78, 30, "rgba(255, 205, 165, 0.35)");
  drift(motion, 7, 2.2, 44, 90, (x, y, age, i) => {
    const size = 4 + age * 9;
    ellipse(ctx, x + Math.sin(motion.now * 2 + i * 1.7) * 11, y, size, size, `rgba(60, 40, 48, ${0.5 * (1 - age)})`);
  });
  drift(motion, 11, 1.5, 30, 100, (x, y, age, i) => {
    glow(ctx, x + (hash(i + 7) - 0.5) * 48, y, 7 * (1 - age) + 2, i % 2 ? "#ffb52e" : "#ff5a26", 1 - age);
  });
}

/** Beats its wings and breathes fire. */
function drawDragon(ctx: Ctx, { now, turn }: Motion) {
  const wag = Math.sin(now * 4) * 8 - turn * 9;
  const beat = Math.sin(now * 5);
  const fire = burst(cycle(now, 3.2), 0.38);
  if (fire > 0.05) {
    const jet = 50 * fire;
    glow(ctx, 0, -62 - jet * 0.5, 22 + jet * 0.6, "#ff7a1c", fire * 0.8);
    for (const [width, reach, color] of [[13, 1, "#ff4a14"], [8.5, 0.82, "#ff9d22"], [4, 0.6, "#fff2a6"]] as const) {
      const lick = Math.sin(now * 26 + width) * 3.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-2, -56);
      ctx.quadraticCurveTo(-width * 1.25, -58 - jet * reach * 0.6, lick, -58 - jet * reach);
      ctx.quadraticCurveTo(width * 1.25, -58 - jet * reach * 0.6, 2, -56);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#c81e2c";
  ctx.beginPath();
  ctx.moveTo(-8, 28);
  ctx.quadraticCurveTo(-3, 42, wag, 56);
  ctx.quadraticCurveTo(5, 42, 8, 28);
  ctx.fill();
  polygon(ctx, "#ffc53d", [[wag - 6, 52], [wag, 64], [wag + 6, 52], [wag, 55]]);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * (1 + beat * 0.17), 1);
    ctx.rotate(beat * -0.12);
    ctx.fillStyle = "#ff8a2b";
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.quadraticCurveTo(20, -30, 38, -22);
    ctx.quadraticCurveTo(33, -10, 37, 6);
    ctx.quadraticCurveTo(28, 1, 27, 15);
    ctx.quadraticCurveTo(19, 9, 11, 21);
    ctx.fill();
    ctx.strokeStyle = "#a31420";
    ctx.lineCap = "round";
    for (const [width, x, y] of [[3.4, 38, -22], [2, 37, 6], [2, 27, 15]]) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(10, -13);
      ctx.quadraticCurveTo(22, -22, x, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  hull(ctx, 17, 36, "#ffc53d");
  hull(ctx, 15, 33, "#c81e2c");
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#ff7a3d";
  for (let r = 0; r < 6; r++) {
    for (let c = -1; c <= 1; c++) {
      const x = c * 8 + (r % 2 ? 4 : 0);
      if (Math.abs(x) > 10) continue;
      ctx.beginPath();
      ctx.arc(x, -6 + r * 6, 4, 0, Math.PI);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 6; i++) polygon(ctx, "#1f9e78", [[-3.5, -8 + i * 7], [0, -15 + i * 7], [3.5, -8 + i * 7]]);

  for (const side of [-1, 1]) {
    polygon(ctx, "#1f9e78", [[side * 7, -34], [side * 17, -30], [side * 8, -24]]);
    ctx.fillStyle = "#ffe9b0";
    ctx.beginPath();
    ctx.moveTo(side * 3, -34);
    ctx.quadraticCurveTo(side * 15, -26, side * 12, -9);
    ctx.quadraticCurveTo(side * 7, -20, side * 2, -26);
    ctx.fill();
  }
  polygon(ctx, "#e02b38", [[-7, -25], [-11, -36], [-5.5, -43], [-6, -54], [0, -58], [6, -54], [5.5, -43], [11, -36], [7, -25], [0, -21]]);
  polygon(ctx, "#ff5a4a", [[-3, -30], [-3, -50], [0, -54], [3, -50], [3, -30]]);
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 6, -36, 2.8, 3.4, "#fff27a", side * 0.4);
    ellipse(ctx, side * 6, -36.5, 1, 2.6, "#1a0c08");
    glow(ctx, side * 6, -36, 8 + fire * 6, "#ffd23c", 0.4 + fire * 0.6);
    ellipse(ctx, side * 3.4, -53, 1.2, 1.5, "#5e0b12");
  }
}

function wakeDuck(ctx: Ctx, motion: Motion) {
  // Round ripples, like a toy bobbing in a bath
  ctx.lineWidth = 2;
  drift(motion, 4, 2.4, 14, 75, (x, y, age) => {
    ctx.strokeStyle = `rgba(200, 240, 245, ${0.45 * (1 - age)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 9 + age * 20, 5 + age * 11, 0, 0, TAU);
    ctx.stroke();
  });
}

/** Waddles, squashes with every bob, and blinks. */
function drawDuck(ctx: Ctx, { now }: Motion) {
  const waddle = Math.sin(now * 4) * 0.07;
  const squash = Math.sin(now * 8) * 0.035;
  const eyes = cycle(now, 2.8) < 0.05 ? 0.15 : 1;
  ctx.rotate(waddle);
  ctx.scale(1 + squash, 1 - squash);
  polygon(ctx, "#f0a91c", [[-8, 22], [0, 37], [8, 22]]);
  ellipse(ctx, 0, 8, 20, 23, "#f0a91c");
  ellipse(ctx, 0, 6, 18, 21, "#ffd83d");
  for (const side of [-1, 1]) ellipse(ctx, side * 14, 10, 6, 14, "#f7bd26", side * -0.2 + waddle);
  ellipse(ctx, -5, 14, 4, 7, "rgba(255, 255, 255, 0.45)", 0.4);
  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate(waddle);
  ellipse(ctx, 0, 0, 14.5, 14, "#f0a91c");
  ellipse(ctx, 0, -1, 13.3, 12.8, "#ffe25c");
  // Little tuft of feathers
  ctx.strokeStyle = "#f0a91c";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (const side of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(side * 4, 9);
    ctx.stroke();
  }
  // Wide flat bill
  for (const [grow, color] of [[1.3, "#cf5508"], [0, "#ff8a1f"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-5 - grow, -8 + grow);
    ctx.quadraticCurveTo(-6 - grow, -15, -10 - grow, -20);
    ctx.quadraticCurveTo(0, -29 - grow * 1.4, 10 + grow, -20);
    ctx.quadraticCurveTo(6 + grow, -15, 5 + grow, -8 + grow);
    ctx.quadraticCurveTo(0, -5 + grow, -5 - grow, -8 + grow);
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 2, -13, 0.9, 1.6, "#a84206");
    ellipse(ctx, side * 8.5, -4.5, 3, 3.6 * eyes, "#1b2730");
    if (eyes === 1) ellipse(ctx, side * 8.5 - 0.9, -5.8, 1.1, 1.2, "#ffffff");
  }
  ctx.restore();
}

function wakeViking(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 46, 12, "rgba(200, 238, 240, 0.4)");
  // Swirls left where the oars pulled
  ctx.lineWidth = 1.8;
  drift(motion, 4, 2, 20, 80, (x, y, age) => {
    ctx.strokeStyle = `rgba(215, 245, 248, ${0.5 * (1 - age)})`;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + side * (27 + age * 4), y, 3 + age * 6, age * 5, age * 5 + 4.4);
      ctx.stroke();
    }
  });
}

/** The crew rows in time: pull, splash, lift, and the ship surges with each stroke. */
function drawViking(ctx: Ctx, { now }: Motion) {
  const stroke = now * 4;
  const row = Math.sin(stroke) * 0.42;
  const inWater = Math.max(0, Math.cos(stroke));
  ctx.translate(0, -2.5 * Math.sin(stroke));
  for (const side of [-1, 1]) {
    for (const y of [-12, 2, 16]) {
      ctx.save();
      ctx.translate(side * 10, y);
      ctx.rotate(side * (0.3 + row));
      if (inWater > 0.1) ellipse(ctx, side * 23, 0, 4 + inWater * 5, 3 + inWater * 3, `rgba(225, 248, 250, ${inWater * 0.55})`);
      ctx.scale(0.86 + inWater * 0.14, 1);
      ctx.fillStyle = "#c89a5e";
      ctx.fillRect(side < 0 ? -20 : 0, -1.1, 20, 2.2);
      ctx.fillRect(side < 0 ? -25 : 18, -2.4, 7, 4.8);
      ctx.restore();
    }
  }
  hull(ctx, 15, 44, "#3f2414");
  hull(ctx, 12, 39, "#8a5a30");
  // Carved prow
  ctx.strokeStyle = "#e0a848";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(0, -50);
  ctx.arc(4, -50, 4, Math.PI, Math.PI * 2.5);
  ctx.stroke();
  for (const side of [-1, 1]) {
    [-20, -9, 2, 13, 24].forEach((y, i) => {
      const x = side * (13 - Math.abs(y - 4) * 0.09);
      ellipse(ctx, x, y, 5, 5, "#2a1a10");
      ellipse(ctx, x, y, 4.1, 4.1, i % 2 ? "#f2c14b" : "#3f7fb8");
      ellipse(ctx, x, y, 1.5, 1.5, "#e8eef0");
    });
  }
  // Striped square sail
  const swell = 6 + Math.sin(stroke) * 2.5;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-23, -14);
  ctx.quadraticCurveTo(0, -14 - swell * 2, 23, -14);
  ctx.lineTo(21, 7);
  ctx.quadraticCurveTo(0, 7 - swell, -21, 7);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? "#f6ead2" : "#c22f2f";
    ctx.fillRect(-24 + i * 6, -30, 6.3, 42);
  }
  ctx.restore();
  ctx.strokeStyle = "#5a3519";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, 7);
  ctx.lineTo(24, 7);
  ctx.stroke();
}

function wakeShark(ctx: Ctx, motion: Motion) {
  foam(ctx, motion, 50, 18, "rgba(190, 232, 245, 0.42)");
  ctx.lineWidth = 1.4;
  drift(motion, 9, 1.8, 40, 85, (x, y, age, i) => {
    ctx.strokeStyle = `rgba(215, 245, 255, ${0.75 * (1 - age)})`;
    ctx.beginPath();
    ctx.arc(x + (hash(i + 3) - 0.5) * 34 + Math.sin(motion.now * 6 + i) * 3, y, 1.5 + hash(i) * 3.5, 0, TAU);
    ctx.stroke();
  });
}

/** Swims with its whole body and snaps its jaws. */
function drawShark(ctx: Ctx, { now, turn }: Motion) {
  const wag = Math.sin(now * 7) * 10 - turn * 6;
  const chomp = Math.abs(Math.sin(cycle(now, 2.4) * 22)) * (cycle(now, 2.4) < 0.285 ? 1 : 0);
  ctx.rotate(Math.sin(now * 7 + 1.2) * 0.06);
  ctx.fillStyle = "#4b6b82";
  ctx.beginPath();
  ctx.moveTo(-9, 20);
  ctx.quadraticCurveTo(-3, 36, wag - 2, 44);
  ctx.lineTo(wag + 2, 44);
  ctx.quadraticCurveTo(4, 36, 9, 20);
  ctx.fill();
  polygon(ctx, "#3a566b", [[wag, 39], [wag - 15, 57], [wag, 50], [wag + 15, 57]]);
  for (const side of [-1, 1]) {
    const fin = Math.sin(now * 3.5) * 5 * side;
    ctx.fillStyle = "#3a566b";
    ctx.beginPath();
    ctx.moveTo(side * 12, -12);
    ctx.quadraticCurveTo(side * 27, -4 + fin * 0.5, side * 31, 13 + fin);
    ctx.quadraticCurveTo(side * 20, 6 + fin * 0.5, side * 11, 7);
    ctx.fill();
  }
  // Pointed snout running into a broad body
  ctx.fillStyle = "#5d8199";
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.bezierCurveTo(10, -48, 17, -32, 17, -14);
  ctx.quadraticCurveTo(17, 10, 8, 27);
  ctx.lineTo(-8, 27);
  ctx.quadraticCurveTo(-17, 10, -17, -14);
  ctx.bezierCurveTo(-17, -32, -10, -48, 0, -54);
  ctx.fill();
  ellipse(ctx, 0, -42, 3, 7, "rgba(255, 255, 255, 0.18)");
  // A wide toothy grin
  ctx.save();
  ctx.translate(0, -31);
  ctx.scale(1, 0.75 + chomp * 0.75);
  ctx.translate(0, 31);
  ctx.beginPath();
  ctx.moveTo(-14, -34);
  ctx.quadraticCurveTo(0, -24, 14, -34);
  ctx.quadraticCurveTo(9, -19, 0, -19);
  ctx.quadraticCurveTo(-9, -19, -14, -34);
  ctx.fillStyle = "#7d1826";
  ctx.fill();
  ctx.clip();
  for (let i = -3; i <= 3; i++) {
    const top = -29.5 - Math.abs(i) * 1.1;
    polygon(ctx, "#ffffff", [[i * 4 - 2.1, top - 1], [i * 4 + 2.1, top - 1], [i * 4, top + 5.5]]);
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 8.5, -39, 3.2, 3.4, "#ffffff");
    ellipse(ctx, side * 8, -39.5, 1.7, 2, "#0e1a22");
    ctx.strokeStyle = "#2c4656";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 4.5, -41);
    ctx.lineTo(side * 11.5, -44);
    ctx.stroke();
    ctx.strokeStyle = "#34505f";
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 14.5, -12 + i * 4.5);
      ctx.lineTo(side * 10, -10 + i * 4.5);
      ctx.stroke();
    }
  }
  // Cockpit and dorsal fin
  ctx.fillStyle = "#1e3340";
  ctx.beginPath();
  ctx.roundRect(-7, -14, 14, 16, 6);
  ctx.fill();
  ctx.fillStyle = "#7fe0ff";
  ctx.beginPath();
  ctx.roundRect(-5.5, -12.5, 11, 6, 4);
  ctx.fill();
  polygon(ctx, "#2f4858", [[0, 3], [4, 20], [0, 24], [-4, 20]]);
}

function wakeGhost(ctx: Ctx, motion: Motion) {
  // Echoes of the ship lag behind on the course it took
  for (let i = 3; i >= 1; i--) {
    const y = i * 21;
    ctx.save();
    ctx.translate(motion.path(y) + Math.sin(motion.now * 2 - i) * 4, y);
    ctx.scale(1 - i * 0.1, 1 - i * 0.1);
    hull(ctx, 19, 40, `rgba(120, 255, 220, ${0.24 - i * 0.055})`);
    ctx.restore();
  }
  drift(motion, 9, 3, 20, 105, (x, y, age, i) => {
    glow(ctx, x + Math.sin(motion.now * 1.3 + i * 2.4) * 17, y, 12 + age * 13, "#5fffd2", 0.38 * (1 - age));
  });
}

/** Fades in and out of sight while lost souls circle it. */
function drawGhost(ctx: Ctx, { now }: Motion) {
  const flicker = 0.5 + Math.sin(now * 2.3) * 0.5;
  const solid = ctx.globalAlpha;
  const souls = (front: boolean) => {
    for (let i = 0; i < 4; i++) {
      for (let tail = 4; tail >= 0; tail--) {
        const angle = now * 1.5 + (i * TAU) / 4 - tail * 0.16;
        if (Math.sin(angle) > 0 !== front) continue;
        const x = Math.cos(angle) * 35;
        const y = Math.sin(angle) * 15 + Math.sin(now * 1.1 + i * 1.7) * 26;
        glow(ctx, x, y, 11 - tail * 1.7, "#7dffe0", 0.85 - tail * 0.16);
        if (!tail) ellipse(ctx, x, y, 2.4, 3, "#f0fffa");
      }
    }
  };
  souls(false);
  ctx.translate(Math.sin(now * 1.2) * 2, Math.cos(now * 0.9) * 3);
  ctx.globalAlpha = solid * (0.7 + Math.sin(now * 1.6) * 0.3);
  hull(ctx, 20, 43, `rgba(150, 255, 225, ${0.35 + flicker * 0.2})`);
  hull(ctx, 17, 40, "rgba(22, 74, 78, 0.95)");
  hull(ctx, 13, 33, "rgba(72, 158, 150, 0.9)");
  ctx.strokeStyle = "rgba(18, 62, 66, 0.9)";
  ctx.lineWidth = 1.4;
  for (const y of [-14, -6, 2, 10, 18, 26]) {
    ctx.beginPath();
    ctx.moveTo(-11, y);
    ctx.lineTo(11, y);
    ctx.stroke();
  }
  // A hole broken through the deck
  polygon(ctx, "#06292d", [[-9, 21], [-3, 17], [2, 21], [7, 18], [5, 27], [-1, 30], [-7, 28]]);
  // Torn sails
  const sway = Math.sin(now * 3.1) * 3.5;
  const sail = (y: number, w: number, h: number) => {
    const points: [number, number][] = [[-w, y], [-w * 0.4, y - 6], [w * 0.4, y - 6], [w, y]];
    for (let i = 0; i <= 8; i++) points.push([w - (i * w) / 4 + (i % 2 ? sway : 0), y + h - (i % 2 ? 8 : 0)]);
    polygon(ctx, "rgba(215, 255, 244, 0.86)", points);
    ctx.strokeStyle = "#0f4348";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-w - 2, y);
    ctx.quadraticCurveTo(0, y - 11, w + 2, y);
    ctx.stroke();
  };
  sail(7, 17, 11);
  sail(-21, 25, 24);
  // A wailing face shows through the sail
  for (const side of [-1, 1]) ellipse(ctx, side * 6.5, -15, 3.4, 4.6, "#0a3c40", side * -0.25);
  ellipse(ctx, 0, -5.5, 3, 4 + flicker * 1.2, "#0a3c40");
  for (const [x, y] of [[-14, 30], [14, 30], [0, -46]]) {
    ellipse(ctx, x, y, 3.6 + flicker, 5 + flicker * 1.5, "rgba(90, 255, 200, 0.5)");
    ellipse(ctx, x, y + 1, 1.8, 2.6, "#eafff6");
  }
  ctx.globalAlpha = solid;
  souls(true);
}

function wakePhoenix(ctx: Ctx, motion: Motion) {
  const { now } = motion;
  // Fire burns along the course on the water
  drift(motion, 6, 1.1, 20, 80, (x, y, age) => glow(ctx, x, y, 34 - age * 14, "#ff5a14", 0.5 * (1 - age)));
  for (const lane of [-1, 1]) ribbon(ctx, motion, 14, 62, 5, "rgba(255, 90, 24, 0.75)", 22, lane * 1.6);
  ribbon(ctx, motion, 12, 84, 11, "#f0421c", 6);
  ribbon(ctx, motion, 12, 68, 7, "#ff9a1f", 5, 0.5);
  ribbon(ctx, motion, 12, 46, 3.5, "#fff0a0", 3.5, 1);
  drift(motion, 16, 1.7, 0, 90, (x, y, age, i) => {
    const wander = (hash(i + 1) - 0.5) * 70 + Math.sin(now * 4 + i * 2) * 6;
    glow(ctx, x + wander, y, 5.5 * (1 - age) + 1.5, i % 3 ? "#ff8a2a" : "#ffe27a", 1 - age);
  });

  // Rays turn slowly behind the bird
  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(now * 0.5);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    const reach = 46 + Math.sin(now * 3 + i * 2) * 8;
    polygon(ctx, "rgba(255, 190, 80, 0.16)", [[-6, -14], [0, -reach], [6, -14]]);
  }
  ctx.restore();

  // Every few seconds it is reborn in a ring of flame
  const reborn = cycle(now, 4.2) / 0.3;
  if (reborn < 1) {
    glow(ctx, 0, -6, 50 + reborn * 45, "#ffb52e", 0.9 * (1 - reborn));
    for (const [lag, width, color] of [[0, 7, "255, 90, 24"], [0.12, 3.5, "255, 226, 122"]] as const) {
      const t = Math.max(0, reborn - lag);
      ctx.strokeStyle = `rgba(${color}, ${1 - t})`;
      ctx.lineWidth = width * (1 - t) + 0.5;
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const angle = (i / 32) * TAU;
        const reach = 20 + t * 58 + Math.sin(angle * 8 + now * 14) * 4;
        ctx.lineTo(Math.cos(angle) * reach, -6 + Math.sin(angle) * reach);
      }
      ctx.stroke();
    }
  }
}

/** Beats wide burning wings, shedding fire. */
function drawPhoenix(ctx: Ctx, { now, turn }: Motion) {
  const beat = Math.sin(now * 4.6);
  const rise = burst(cycle(now, 4.2), 0.3);
  ctx.scale(1 + rise * 0.12, 1 + rise * 0.12);
  // Wings: long feathers fan out from the shoulder, in three layers
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * (1.04 + beat * 0.14), 1);
    ctx.translate(7, -10);
    ctx.rotate(beat * -0.2 - rise * 0.25 + turn * side * 0.12);
    glow(ctx, 20, -2, 34, "#ff7a1c", 0.35 + rise * 0.4);
    for (const [reach, width, color] of [[37, 6, "#e8361a"], [29, 5.2, "#ff8a1c"], [20, 4.4, "#ffd54a"]] as const) {
      for (let i = 0; i < 6; i++) {
        // The feathers follow one after another, so each beat rolls out to the tips.
        const angle = -0.75 + i * (0.36 + Math.sin(now * 4.6 - i * 0.5) * 0.035);
        const length = reach * (1 - i * 0.085) * (1 + Math.sin(now * 9 - i) * 0.03);
        ellipse(ctx, Math.cos(angle) * length * 0.5, Math.sin(angle) * length * 0.5, length * 0.55, width, color, angle);
      }
    }
    ctx.restore();
  }
  hull(ctx, 13, 32, "#c8281a");
  hull(ctx, 11, 29, "#ff9a1f");
  hull(ctx, 7, 22, "#ffe07a");
  // Head and crest
  for (const side of [-1, 0, 1]) {
    ctx.strokeStyle = side ? "#ff8a1c" : "#ffe07a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.quadraticCurveTo(side * 6, -26, side * 9 + Math.sin(now * 4 + side) * 1.5, -17);
    ctx.stroke();
  }
  ellipse(ctx, 0, -38, 8, 9.5, "#e8361a");
  ellipse(ctx, 0, -39, 6.2, 7.6, "#ff9a1f");
  polygon(ctx, "#ffe9a8", [[-3.8, -45], [0, -57], [3.8, -45]]);
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 4.6, -41, 2.1, 2.5, "#ffffff");
    ellipse(ctx, side * 4.6, -41.5, 1.1, 1.6, "#3a0d05");
  }
  glow(ctx, 0, -14, 26, "#ffd54a", 0.3 + rise * 0.6 + Math.sin(now * 8) * 0.06);
}

/** A tapering arm that curls and sways, with suckers along its inner edge. */
function tentacle(ctx: Ctx, side: number, y: number, angle: number, length: number, curl: number, phase: number, now: number, lash = 0) {
  const steps = 14;
  const points: { x: number; y: number; a: number; w: number }[] = [];
  let x = side * 9;
  let py = y;
  let a = angle;
  const stretch = (length * (1 + lash * 0.3)) / steps;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push({ x, y: py, a, w: 5.4 * (1 - t) + 0.7 });
    x += side * Math.cos(a) * stretch;
    py += Math.sin(a) * stretch;
    // While lashing out the arm uncurls and whips.
    a += (curl * (1 - lash * 0.75) * (0.4 + t * 1.8)) / steps + Math.sin(now * (3 + lash * 5) + phase - t * 4) * (0.065 + lash * 0.05);
  }
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x - side * Math.sin(p.a) * p.w, p.y + Math.cos(p.a) * p.w);
  for (const p of [...points].reverse()) ctx.lineTo(p.x + side * Math.sin(p.a) * p.w, p.y - Math.cos(p.a) * p.w);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "#2a0f45";
  ctx.stroke();
  ctx.fillStyle = "#7b35b8";
  ctx.fill();
  ctx.fillStyle = "#f7b8ff";
  ctx.beginPath();
  for (let i = 1; i < steps - 1; i += 2) {
    const p = points[i];
    const size = 2 * (1 - i / steps) + 0.6;
    const cx = p.x - side * Math.sin(p.a) * p.w * 0.5;
    const cy = p.y + Math.cos(p.a) * p.w * 0.5;
    ctx.moveTo(cx + size, cy);
    ctx.arc(cx, cy, size, 0, TAU);
  }
  ctx.fill();
  return points[steps];
}

const KRAKEN_LASH = 4;

function wakeKraken(ctx: Ctx, motion: Motion) {
  const { now, path } = motion;
  const lash = burst(cycle(now, KRAKEN_LASH), 0.34);

  // The sea turns beneath it
  ctx.save();
  ctx.translate(0, 6);
  ctx.scale(1, 0.92);
  ctx.rotate(now * 1.3);
  ctx.lineCap = "round";
  for (let arm = 0; arm < 5; arm++) {
    ctx.strokeStyle = arm % 2 ? "rgba(141, 255, 240, 0.22)" : "rgba(176, 108, 255, 0.34)";
    ctx.lineWidth = arm % 2 ? 2 : 3.5;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const angle = (arm * TAU) / 5 + i * 0.17;
      ctx.lineTo(Math.cos(angle) * (62 - i * 3.6), Math.sin(angle) * (62 - i * 3.6));
    }
    ctx.stroke();
  }
  ctx.restore();

  // Ink clouds the course, full of glowing bubbles
  drift(motion, 6, 2, 20, 80, (x, y, age) => glow(ctx, x, y, 38 - age * 12, "#8a2be2", 0.6 * (1 - age)));
  ribbon(ctx, motion, 16, 80, 13, "rgba(28, 6, 52, 0.75)", 6);
  ribbon(ctx, motion, 16, 70, 7, "rgba(96, 30, 160, 0.7)", 8, 1.4);
  drift(motion, 13, 2.3, 24, 120, (x, y, age, i) => {
    const bx = x + (hash(i + 5) - 0.5) * 50 + Math.sin(now * 3 + i * 1.8) * 5;
    glow(ctx, bx, y, 5 + hash(i) * 5, i % 3 ? "#5cffe1" : "#d58bff", 0.95 * (1 - age));
  });

  // More arms break the surface in its wake, then sink again
  for (let i = 0; i < 3; i++) {
    const age = cycle(now, 2.7, i / 3);
    const up = Math.sin(age * Math.PI);
    const y = 48 + age * 74;
    const side = i % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(path(y) + side * 17, y);
    ctx.scale(up * 0.62, up * 0.62);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(141, 255, 240, ${up * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(side * 9, 3, 13, 6, 0, 0, TAU);
    ctx.stroke();
    tentacle(ctx, side, 0, -1.25, 36, 2.6, i * 2, now);
    ctx.restore();
  }

  // Its lash sends a shock across the water
  const shock = (cycle(now, KRAKEN_LASH) - 0.12) / 0.3;
  if (shock > 0 && shock < 1) {
    glow(ctx, 0, 0, 45 + shock * 50, "#a04dff", 0.8 * (1 - shock));
    for (const lag of [0, 0.18]) {
      const t = Math.max(0, shock - lag);
      ctx.strokeStyle = `rgba(141, 255, 240, ${0.85 * (1 - t)})`;
      ctx.lineWidth = 5 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 24 + t * 62, 22 + t * 56, 0, 0, TAU);
      ctx.stroke();
    }
  }
  if (lash > 0.1) glow(ctx, 0, 0, 70, "#5cffe1", lash * 0.3);
}

/** Its arms writhe, then all lash out at once with lightning between them. */
function drawKraken(ctx: Ctx, { now, turn }: Motion) {
  const pulse = 0.5 + Math.sin(now * 3) * 0.5;
  const t = cycle(now, KRAKEN_LASH);
  const lash = burst(t, 0.34);
  const blink = t > 0.7 && t < 0.735 ? 0.12 : 1;
  const tips: { x: number; y: number }[] = [];
  for (const side of [-1, 1]) {
    const lean = turn * side * -0.25;
    tips.push(tentacle(ctx, side, 30, 1.25 + lean, 48, -1.7, side, now, lash));
    tips.push(tentacle(ctx, side, 16, 0.6 + lean, 44, 1.9, 2 + side, now, lash));
    tips.push(tentacle(ctx, side, 0, -0.1 + lean, 38, -2.4, 4 + side, now, lash));
  }
  // A wrecked hull, held together by the beast.
  hull(ctx, 18, 38, "#1c0d2c");
  hull(ctx, 15.5, 35, "#38465a");
  hull(ctx, 11.5, 30, "#1b2432");
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.strokeStyle = `rgba(92, 255, 225, ${0.55 + pulse * 0.45})`;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-4, 11);
  ctx.lineTo(3, 17);
  ctx.lineTo(-3, 24);
  ctx.lineTo(1, 31);
  ctx.moveTo(3, 17);
  ctx.lineTo(8, 21);
  ctx.moveTo(-4, 11);
  ctx.lineTo(-9, 13);
  ctx.stroke();
  glow(ctx, 0, 17, 24, "#5cffe1", 0.25 + pulse * 0.25 + lash * 0.5);

  if (lash > 0.25) {
    // The bolts take a new shape many times a second
    const flash = Math.floor(now * 18);
    for (const [width, color] of [[4.5, `rgba(92, 255, 225, ${lash * 0.35})`], [1.5, `rgba(240, 255, 252, ${lash})`]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      tips.forEach((tip, i) => {
        ctx.moveTo(0, 16);
        for (let k = 1; k <= 5; k++) {
          const jag = k < 5 ? 11 : 0;
          ctx.lineTo((tip.x * k) / 5 + (hash(flash + i * 9 + k) - 0.5) * jag, 16 + ((tip.y - 16) * k) / 5 + (hash(flash + i * 5 + k * 3) - 0.5) * jag);
        }
      });
      ctx.stroke();
    }
    for (const tip of tips) glow(ctx, tip.x, tip.y, 13, "#8dfff0", lash);
  }

  // Fins, then the head rising over the bow.
  for (const side of [-1, 1]) polygon(ctx, "#5a2391", [[side * 6, -44], [side * 20, -40 + Math.sin(now * 2.6) * 2], [side * 12, -26]]);
  const head = (grow: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -60 - grow);
    ctx.bezierCurveTo(15 + grow, -48, 18 + grow, -22, 11 + grow, -9 + grow);
    ctx.quadraticCurveTo(0, -2 + grow, -11 - grow, -9 + grow);
    ctx.bezierCurveTo(-18 - grow, -22, -15 - grow, -48, 0, -60 - grow);
    ctx.fill();
  };
  head(1.6, "#2a0f45");
  const skin = ctx.createLinearGradient(0, -60, 0, -4);
  skin.addColorStop(0, "#c56bff");
  skin.addColorStop(0.55, "#8438c4");
  skin.addColorStop(1, "#54208a");
  head(0, skin);
  for (const [x, y, r] of [[-4, -46, 2.2], [4, -40, 2.8], [-5, -34, 1.8], [1, -51, 1.5]]) {
    ellipse(ctx, x, y, r, r * 1.3, `rgba(120, 255, 232, ${0.45 + pulse * 0.5})`);
  }
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 7, -20, 5.6, 6.4, "#22093a", side * 0.35);
    ellipse(ctx, side * 7, -20, 4.4, 5.2 * blink, "#ffe14d", side * 0.35);
    ellipse(ctx, side * 6.6 + turn * 1.6, -20, 1.3, 4.4 * blink, "#1a0626");
    glow(ctx, side * 7, -20, 11 + lash * 8, "#ffe14d", (0.35 + lash * 0.6) * blink);
    ctx.strokeStyle = "#22093a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(side * 2, -23);
    ctx.lineTo(side * 12, -28);
    ctx.stroke();
  }
  // Sparks circle the legendary boat.
  for (let i = 0; i < 8; i++) {
    const angle = now * 1.1 + (i * TAU) / 8;
    const size = 5 + Math.sin(now * 5 + i * 2) * 2;
    glow(ctx, Math.cos(angle) * (36 + lash * 14), -4 + Math.sin(angle) * (54 + lash * 10), size, i % 2 ? "#8dfff0" : "#e0a3ff", 0.95);
  }
}

export const SKINS: Record<SkinId, Skin> = {
  kraken: { name: "Kraken", rarity: "Legendary", price: 2500, light: "#a04dff", wake: wakeKraken, draw: drawKraken },
  phoenix: { name: "Phoenix", rarity: "Legendary", price: 1500, light: "#ff7a1c", wake: wakePhoenix, draw: drawPhoenix },
  dragon: { name: "Dragon", rarity: "Epic", price: 1000, light: "#ff6a3c", wake: wakeDragon, draw: drawDragon },
  ghost: { name: "Ghost ship", rarity: "Epic", price: 800, light: "#4dffd0", wake: wakeGhost, draw: drawGhost },
  pirate: { name: "Pirate", rarity: "Epic", price: 600, light: "#ffb35c", wake: wakePirate, draw: drawPirate },
  shark: { name: "Shark", rarity: "Rare", price: 450, light: "#7fd4ff", wake: wakeShark, draw: drawShark },
  viking: { name: "Viking", rarity: "Rare", price: 300, light: "#ffb35c", wake: wakeViking, draw: drawViking },
  swan: { name: "Swan", rarity: "Rare", price: 200, light: "#bfe6ff", wake: wakeSwan, draw: drawSwan },
  duck: { name: "Rubber duck", rarity: "Common", price: 100, light: "#ffe27a", wake: wakeDuck, draw: drawDuck },
  classic: { name: "Lantern boat", rarity: "Common", price: 0, light: "#ffb35c", wake: wakeClassic, draw: drawClassic },
};

export const SKIN_IDS = Object.keys(SKINS) as SkinId[];

/** Boats used to unlock by best score. Anyone who earned one that way keeps it. */
export function boatsEarnedBefore(best: number): SkinId[] {
  const scores: Partial<Record<SkinId, number>> = { classic: 0, swan: 10, pirate: 25, dragon: 45, kraken: 75 };
  return SKIN_IDS.filter((id) => best >= (scores[id] ?? Infinity));
}
