// Game rules only: no drawing and no DOM, so it can be simulated on its own.

export const HEIGHT = 800;
export const POWER_INTERVAL = 47;
export const MAX_LIVES = 3;

const BOAT_RADIUS = 12;
const BOAT_HALF_LENGTH = 20;
const BOAT_SPEED = 360;
const WHIRL_REACH = 135;
const SPAWN_Y = -90;
const BOAT_Y = HEIGHT - 150;
/** How much slower the world moves for a moment after a crash. */
const SLOWMO_SCALE = 0.35;
const SLOWMO_TIME = 2;

export type PowerKind = "shield" | "magnet" | "slow" | "double";
export type ObstacleKind = "rock" | "log" | "whirlpool" | "gate" | "crocodile";

export const POWERS: Record<PowerKind, { name: string; description: string; color: string; duration: number; price: number }> = {
  shield: { name: "Shield", description: "Blocks your next crash", color: "#7dd3fc", duration: Infinity, price: 20 },
  magnet: { name: "Magnet", description: "Pulls lanterns to you for 12 s", color: "#fb7185", duration: 12, price: 10 },
  slow: { name: "Slow water", description: "Halves the river's speed for 10 s", color: "#c4b5fd", duration: 10, price: 15 },
  double: { name: "Double", description: "Lanterns count twice for 15 s", color: "#bef264", duration: 15, price: 10 },
};

export const POWER_KINDS = Object.keys(POWERS) as PowerKind[];

/** How many of each power the boat carries, bought before the game. */
export type Stock = Record<PowerKind, number>;
export const EMPTY_STOCK: Stock = { shield: 0, magnet: 0, slow: 0, double: 0 };
export const MAX_STOCK = 3;

export const STAGES: { at: number; kind: ObstacleKind; name: string; warning: string }[] = [
  { at: 0, kind: "rock", name: "Rocks", warning: "Steer around the rocks" },
  { at: 15, kind: "log", name: "Drifting logs", warning: "They slide from bank to bank" },
  { at: 35, kind: "whirlpool", name: "Whirlpools", warning: "They drag you in, so keep your distance" },
  { at: 65, kind: "gate", name: "Rock gates", warning: "Only one gap to fit through" },
  { at: 95, kind: "crocodile", name: "Crocodiles", warning: "They hunt you, so dodge late" },
];

export type Obstacle = {
  id: number;
  kind: Exclude<ObstacleKind, "gate">;
  x: number;
  y: number;
  vx: number;
  /** Half extents of the solid line through the obstacle, plus its radius. */
  hx: number;
  hy: number;
  r: number;
};

export type Lantern = { id: number; x: number; y: number };
export type PowerUp = { id: number; kind: PowerKind; x: number; y: number };

export type GameEvent =
  | { type: "lantern"; x: number; y: number; points: number }
  | { type: "power-spawn"; kind: PowerKind }
  | { type: "power"; kind: PowerKind; x: number; y: number }
  | { type: "hit"; x: number; y: number }
  | { type: "blocked"; x: number; y: number }
  | { type: "over" };

export type Input = {
  /** -1 steers left, 1 steers right. The boat never moves up or down. */
  dx: number;
  /** Where a finger or mouse drag wants the boat to be. */
  targetX: number | null;
};

export type Game = {
  width: number;
  ambient: boolean;
  time: number;
  scroll: number;
  score: number;
  lanternCount: number;
  lives: number;
  over: boolean;
  invulnerable: number;
  boat: { x: number; y: number; tilt: number };
  /** Speed left over from bouncing off an obstacle, and how long steering stays weak. */
  bounce: { vx: number; vy: number; daze: number };
  /** Real seconds of slow motion left after a crash. */
  slowmo: number;
  obstacles: Obstacle[];
  lanterns: Lantern[];
  powerUps: PowerUp[];
  shield: boolean;
  stock: Stock;
  active: Record<"magnet" | "slow" | "double", number>;
  nextPower: number;
  powerBag: PowerKind[];
  stage: number;
  toObstacle: number;
  toLantern: number;
  nextId: number;
  events: GameEvent[];
};

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function createGame(width: number, ambient = false, stock: Stock = EMPTY_STOCK): Game {
  return {
    width,
    ambient,
    time: 0,
    scroll: 0,
    score: 0,
    lanternCount: 0,
    lives: MAX_LIVES,
    over: false,
    invulnerable: 0,
    boat: { x: width / 2, y: BOAT_Y, tilt: 0 },
    bounce: { vx: 0, vy: 0, daze: 0 },
    slowmo: 0,
    obstacles: [],
    lanterns: [],
    powerUps: [],
    shield: false,
    stock: { ...stock },
    active: { magnet: 0, slow: 0, double: 0 },
    nextPower: POWER_INTERVAL,
    powerBag: [],
    stage: -1,
    toObstacle: 260,
    toLantern: 40,
    nextId: 1,
    events: [],
  };
}

export function resizeGame(game: Game, width: number) {
  const ratio = width / game.width;
  if (ratio === 1) return;
  for (const item of [game.boat, ...game.obstacles, ...game.lanterns, ...game.powerUps]) item.x *= ratio;
  game.width = width;
}

/** River speed in units per second. Rises for the first three minutes. */
export const riverSpeed = (game: Game) => (game.ambient ? 70 : 155 + Math.min(game.time, 180) * 1);

/** Distance from a point to the obstacle's edge; negative when inside. */
function edgeDistance(o: Obstacle, x: number, y: number) {
  const nx = clamp(x, o.x - o.hx, o.x + o.hx);
  const ny = clamp(y, o.y - o.hy, o.y + o.hy);
  return Math.hypot(x - nx, y - ny) - o.r;
}

const hitsBoat = (o: Obstacle, x: number, y: number) =>
  [-BOAT_HALF_LENGTH, 0, BOAT_HALF_LENGTH].some((offset) => edgeDistance(o, x, y + offset) < BOAT_RADIUS);

const isClear = (game: Game, x: number, y: number, gap: number) =>
  game.obstacles.every((o) => edgeDistance(o, x, y) > gap);

function addObstacle(game: Game, obstacle: Omit<Obstacle, "id">) {
  game.obstacles.push({ ...obstacle, id: game.nextId++ });
  // Nothing worth collecting should sit inside something solid.
  game.lanterns = game.lanterns.filter((l) => l.y > 0 || isClear(game, l.x, l.y, 22));
}

function spawnObstacle(game: Game) {
  const { width, time } = game;
  const unlocked = STAGES.slice(0, game.stage + 1).map((s) => s.kind);
  // Newer obstacles are picked more often than the ones you already know.
  const weights = unlocked.map((_, i) => 1 + i * 0.45);
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  let kind = unlocked[0];
  for (let i = 0; i < unlocked.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      kind = unlocked[i];
      break;
    }
  }
  // Never bury a power that is still arriving.
  const powerArriving = game.powerUps.some((p) => p.y < 140);
  if (powerArriving && kind !== "crocodile") kind = "rock";

  let spacing = clamp(250 - time * 0.55, 165, 250);

  if (kind === "rock") {
    const count = time > 40 && Math.random() < 0.5 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const r = rand(20, 34);
      // Some rocks aim for the boat, so staying still is never safe.
      const x = i === 0 && Math.random() < 0.4 ? game.boat.x + rand(-30, 30) : rand(r, width - r);
      const px = clamp(x, r, width - r);
      if (game.powerUps.some((p) => p.y < 140 && Math.abs(p.x - px) < r + 50)) continue;
      if (!isClear(game, px, SPAWN_Y, r + 46)) continue;
      addObstacle(game, { kind, x: px, y: SPAWN_Y, vx: 0, hx: 0, hy: 0, r });
    }
  } else if (kind === "log") {
    const hx = Math.min(rand(52, 80), width * 0.12);
    const speed = rand(45, 75) + Math.min(time, 120) * 0.35;
    addObstacle(game, { kind, x: rand(hx + 14, width - hx - 14), y: SPAWN_Y, vx: Math.random() < 0.5 ? speed : -speed, hx, hy: 0, r: 12 });
  } else if (kind === "whirlpool") {
    addObstacle(game, { kind, x: rand(60, width - 60), y: SPAWN_Y - 30, vx: 0, hx: 0, hy: 0, r: 24 });
    spacing += 50;
  } else if (kind === "gate") {
    const gap = clamp(165 - time * 0.25, 118, 165);
    const center = clamp(game.boat.x + rand(-200, 200), gap / 2 + 20, width - gap / 2 - 20);
    const y = SPAWN_Y - 60;
    const r = 25;
    for (let x = center - gap / 2 - r; x > -r; x -= 47) addObstacle(game, { kind: "rock", x, y: y + rand(-7, 7), vx: 0, hx: 0, hy: 0, r });
    for (let x = center + gap / 2 + r; x < width + r; x += 47) addObstacle(game, { kind: "rock", x, y: y + rand(-7, 7), vx: 0, hx: 0, hy: 0, r });
    spacing += 130;
  } else {
    addObstacle(game, { kind, x: rand(30, width - 30), y: SPAWN_Y, vx: 0, hx: 0, hy: 26, r: 13 });
  }

  game.toObstacle = spacing;
}

function spawnLantern(game: Game) {
  // Each wave is a small random cluster, so lanterns never line up neatly.
  const count = 1 + Math.floor(Math.random() * 3);
  const gap = rand(55, 95);
  for (let i = 0; i < count; i++) {
    const x = rand(28, game.width - 28);
    const y = -50 - i * gap;
    const nearPower = game.powerUps.some((p) => Math.hypot(p.x - x, p.y - y) < 70);
    if (!nearPower && isClear(game, x, y, 26)) game.lanterns.push({ id: game.nextId++, x, y });
  }
  game.toLantern = rand(120, 200);
}

function spawnPower(game: Game) {
  // Deal every power once before repeating any.
  if (!game.powerBag.length) game.powerBag = [...POWER_KINDS].sort(() => Math.random() - 0.5);
  const kind = game.powerBag.pop()!;
  let best = { x: game.width / 2, room: -Infinity };
  for (let i = 0; i < 24; i++) {
    const x = rand(50, game.width - 50);
    const room = Math.min(...game.obstacles.map((o) => edgeDistance(o, x, -60)), 200);
    if (room > best.room) best = { x, room };
  }
  game.lanterns = game.lanterns.filter((l) => Math.hypot(l.x - best.x, l.y + 60) > 50);
  game.powerUps.push({ id: game.nextId++, kind, x: best.x, y: -60 });
  game.events.push({ type: "power-spawn", kind });
}

function givePower(game: Game, kind: PowerKind, x: number, y: number) {
  if (kind === "shield") game.shield = true;
  else game.active[kind] = POWERS[kind].duration;
  game.events.push({ type: "power", kind, x, y });
}

/** Uses one carried power. Does nothing while that power is already running, so none is wasted. */
export function spendPower(game: Game, kind: PowerKind) {
  const running = kind === "shield" ? game.shield : game.active[kind] > 0;
  if (game.over || running || game.stock[kind] <= 0) return;
  game.stock[kind]--;
  givePower(game, kind, game.boat.x, game.boat.y);
}

/** Knocks the boat downstream and away from whatever it touched. */
function bounceOff(game: Game, o: Obstacle) {
  const { boat, bounce, width } = game;
  const gap = boat.x - clamp(boat.x, o.x - o.hx, o.x + o.hx);
  // Hit dead center: go toward the side with more open water.
  const side = Math.abs(gap) > 3 ? Math.sign(gap) : boat.x < width / 2 ? 1 : -1;
  bounce.vx = side * 420;
  bounce.vy = 1000;
  bounce.daze = 0.5;
  game.slowmo = SLOWMO_TIME;
  boat.tilt += side * 0.6;
}

function moveBoat(game: Game, input: Input, dt: number) {
  const { boat, bounce, width } = game;
  const beforeX = boat.x;
  bounce.daze = Math.max(0, bounce.daze - dt);
  const speed = bounce.daze > 0 ? BOAT_SPEED * 0.25 : BOAT_SPEED;
  if (input.dx) {
    boat.x += input.dx * speed * dt;
  } else if (input.targetX !== null) {
    const reach = speed * 1.35 * dt;
    boat.x += clamp(input.targetX - boat.x, -reach, reach);
  }
  const steer = dt > 0 ? clamp((boat.x - beforeX) / dt / BOAT_SPEED, -1, 1) : 0;
  boat.tilt += (steer * 0.35 - boat.tilt) * Math.min(1, dt * 10);

  for (const o of game.obstacles) {
    if (o.kind !== "whirlpool") continue;
    const dx = o.x - boat.x;
    const dy = o.y - boat.y;
    const distance = Math.hypot(dx, dy);
    if (distance > WHIRL_REACH || distance < 1) continue;
    boat.x += (dx / distance) * (1 - distance / WHIRL_REACH) * 210 * dt;
  }

  // The push fades, and the boat glides back up to its usual row.
  boat.x += bounce.vx * dt;
  bounce.vx *= Math.exp(-6 * dt);
  bounce.vy += ((BOAT_Y - boat.y) * 20 - bounce.vy * 9) * dt;
  boat.y += bounce.vy * dt;

  boat.x = clamp(boat.x, 18, width - 18);
}

function tick(game: Game, input: Input, realDt: number) {
  // After a crash the world slows for a moment, but the boat and the timers keep real time.
  const dt = game.slowmo > 0 ? realDt * SLOWMO_SCALE : realDt;
  game.slowmo = Math.max(0, game.slowmo - realDt);
  game.time += dt;
  game.invulnerable = Math.max(0, game.invulnerable - realDt);
  for (const key of ["magnet", "slow", "double"] as const) game.active[key] = Math.max(0, game.active[key] - realDt);

  // Slow water affects the river, never the boat or the power clock.
  const worldDt = game.active.slow > 0 ? dt * 0.5 : dt;
  const travel = riverSpeed(game) * worldDt;
  game.scroll += travel;

  game.toLantern -= travel;
  if (game.toLantern <= 0) spawnLantern(game);

  if (!game.ambient) {
    const next = STAGES[game.stage + 1];
    if (next && game.time >= next.at) game.stage++;
    game.nextPower -= dt;
    if (game.nextPower <= 0) {
      game.nextPower += POWER_INTERVAL;
      spawnPower(game);
    }
    game.toObstacle -= travel;
    if (game.toObstacle <= 0) spawnObstacle(game);
    moveBoat(game, input, realDt);
  }

  const { boat } = game;
  for (const o of game.obstacles) {
    o.y += travel;
    if (o.kind === "log") {
      o.x += o.vx * worldDt;
      const edge = o.hx + o.r;
      if (o.x < edge) o.vx = Math.abs(o.vx);
      if (o.x > game.width - edge) o.vx = -Math.abs(o.vx);
    } else if (o.kind === "crocodile") {
      // Swims with the current, and commits to its line once it gets close.
      o.y += 45 * worldDt;
      const chasing = o.y > -40 && o.y < boat.y - 150;
      const wanted = chasing ? clamp((boat.x - o.x) * 2.5, -165, 165) : 0;
      o.vx += (wanted - o.vx) * Math.min(1, worldDt * 5);
      o.x += o.vx * worldDt;
    }
  }

  for (const l of game.lanterns) {
    l.y += travel;
    if (game.active.magnet > 0) {
      const dx = boat.x - l.x;
      const dy = boat.y - l.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 260 && distance > 1) {
        const pull = Math.min(distance, 520 * dt);
        l.x += (dx / distance) * pull;
        l.y += (dy / distance) * pull;
      }
    }
  }
  for (const p of game.powerUps) p.y += travel;

  if (!game.ambient) {
    game.lanterns = game.lanterns.filter((l) => {
      if (Math.abs(l.x - boat.x) > 30 || Math.abs(l.y - boat.y) > 44) return true;
      const points = game.active.double > 0 ? 2 : 1;
      game.score += points;
      game.lanternCount++;
      game.events.push({ type: "lantern", x: l.x, y: l.y, points });
      return false;
    });

    game.powerUps = game.powerUps.filter((p) => {
      if (Math.abs(p.x - boat.x) > 38 || Math.abs(p.y - boat.y) > 50) return true;
      givePower(game, p.kind, p.x, p.y);
      return false;
    });

    const touched = game.invulnerable <= 0 && game.obstacles.find((o) => hitsBoat(o, boat.x, boat.y));
    if (touched) {
      game.invulnerable = 1.8;
      bounceOff(game, touched);
      if (game.shield) {
        game.shield = false;
        game.events.push({ type: "blocked", x: boat.x, y: boat.y });
      } else {
        game.lives--;
        game.events.push({ type: "hit", x: boat.x, y: boat.y });
        if (game.lives <= 0) {
          game.over = true;
          game.events.push({ type: "over" });
        }
      }
    }
  }

  const onScreen = (item: { y: number }) => item.y < HEIGHT + 150;
  game.obstacles = game.obstacles.filter(onScreen);
  game.lanterns = game.lanterns.filter(onScreen);
  game.powerUps = game.powerUps.filter(onScreen);
}

export function step(game: Game, input: Input, dt: number) {
  // Small fixed slices keep fast objects from skipping through the boat.
  const slices = Math.max(1, Math.ceil(dt / 0.017));
  for (let i = 0; i < slices && !game.over; i++) tick(game, input, dt / slices);
}
