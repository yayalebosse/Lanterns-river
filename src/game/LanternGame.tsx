import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Heart, Hourglass, Magnet, Minus, Pause, Play, Plus, Shield, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { usePersistentState } from "../hooks";
import { cn } from "../utils/cn";
import {
  createGame,
  EMPTY_STOCK,
  HEIGHT,
  MAX_LIVES,
  MAX_STOCK,
  POWER_INTERVAL,
  POWER_KINDS,
  POWERS,
  resizeGame,
  spendPower,
  STAGES,
  step,
  type Game,
  type Input,
  type PowerKind,
  type Stock,
} from "./engine";
import { setSpriteScale } from "./canvas";
import { draw, type Effect } from "./render";
import SkinPicker from "./SkinPicker";
import { boatsEarnedBefore, SKIN_IDS, SKINS, type SkinId } from "./skins";
import { sounds, unlockSound } from "./sound";

type Screen = "menu" | "help" | "shop" | "boats" | "playing" | "paused" | "over";
type Banner = { id: number; title: string; text: string; color: string };

const POWER_ICONS: Record<PowerKind, LucideIcon | null> = { shield: Shield, magnet: Magnet, slow: Hourglass, double: null };

const KEYS: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** Lanterns used to be worth 10 points each, so older best scores are scaled down. */
const previousBest = () => {
  try {
    return Math.round(Number(localStorage.getItem("lantern-river.best")) / 10) || 0;
  } catch {
    return 0;
  }
};

const snapshot = (game: Game) => ({
  score: game.score,
  lives: game.lives,
  shield: game.shield,
  // Quarter seconds are fine enough for the timer bars, and mean fewer page updates.
  active: {
    magnet: Math.ceil(game.active.magnet * 4) / 4,
    slow: Math.ceil(game.active.slow * 4) / 4,
    double: Math.ceil(game.active.double * 4) / 4,
  },
  stock: { ...game.stock },
});

/** More pixels than this only make the game slower, not nicer. */
const MAX_PIXELS = 2_200_000;

const plural = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function PowerIcon({ kind, className }: { kind: PowerKind; className?: string }) {
  const Icon = POWER_ICONS[kind];
  return (
    <span
      style={{ background: POWERS[kind].color }}
      className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold text-[#0b2330]", className)}
    >
      {Icon ? <Icon className="h-[60%] w-[60%]" strokeWidth={2.5} aria-hidden /> : "×2"}
    </span>
  );
}

const CHEAPEST = Math.min(...POWER_KINDS.map((kind) => POWERS[kind].price));

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  // Focus without scrolling, so tall panels still open at the top on phones.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <button ref={ref} onClick={onClick} className="w-full rounded-xl bg-[#ffb454] px-6 py-3.5 text-lg font-bold text-[#2b1405] outline-none transition hover:bg-[#ffc778] focus-visible:ring-4 focus-visible:ring-white/60">
      {children}
    </button>
  );
}

function SecondaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl bg-white/10 px-6 py-3 font-semibold text-white outline-none transition hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/60">
      {children}
    </button>
  );
}

export default function LanternGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game>(createGame(600, true));
  const effectsRef = useRef<Effect[]>([]);
  const inputRef = useRef<Input>({ dx: 0, targetX: null });
  const keysRef = useRef(new Set<string>());
  const dragRef = useRef<{ id: number; x: number } | null>(null);
  const scaleRef = useRef(1);
  const bannerId = useRef(0);

  const [screen, setScreen] = useState<Screen>("menu");
  const [hud, setHud] = useState(() => snapshot(gameRef.current));
  const [banner, setBanner] = useState<Banner | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [best, setBest] = usePersistentState("lantern-river.best-score", previousBest());
  // Points from the last finished game, minus whatever has been spent since.
  const [points, setPoints] = usePersistentState("lantern-river.points", 0);
  const [chosenSkin, setSkin] = usePersistentState<SkinId>("lantern-river.skin", "classic");
  const [owned, setOwned] = usePersistentState<SkinId[]>("lantern-river.boats", boatsEarnedBefore(best));
  // Every finished game adds its score here. Boats are paid from this, never from the points for powers.
  const [savings, setSavings] = usePersistentState("lantern-river.savings", 0);
  const skin = owned.includes(chosenSkin) ? chosenSkin : "classic";
  const [affordable, setAffordable] = useState<SkinId[]>([]);
  const [cart, setCart] = useState<Stock>(EMPTY_STOCK);
  const [sound, setSound] = usePersistentState("lantern-river.sound", true);

  const live = useRef({ screen, sound, best, skin, owned, savings });
  useEffect(() => {
    live.current = { screen, sound, best, skin, owned, savings };
  }, [screen, sound, best, skin, owned, savings]);

  const releaseControls = () => {
    keysRef.current.clear();
    inputRef.current = { dx: 0, targetX: null };
    dragRef.current = null;
  };

  const left = points - POWER_KINDS.reduce((sum, kind) => sum + cart[kind] * POWERS[kind].price, 0);

  const openShop = () => {
    unlockSound();
    toMenu();
    setCart(EMPTY_STOCK);
    setScreen("shop");
  };

  const openBoats = () => {
    toMenu();
    setScreen("boats");
  };

  const buyBoat = (id: SkinId) => {
    if (owned.includes(id) || savings < SKINS[id].price) return;
    setSavings(savings - SKINS[id].price);
    setOwned([...owned, id]);
    setSkin(id);
    if (sound) sounds.power();
  };

  const changeCart = (kind: PowerKind, by: number) => setCart((c) => ({ ...c, [kind]: c[kind] + by }));

  const start = () => {
    setPoints(left);
    unlockSound();
    releaseControls();
    gameRef.current = createGame(gameRef.current.width, false, cart);
    effectsRef.current = [];
    setHud(snapshot(gameRef.current));
    setBanner(null);
    setNewBest(false);
    setScreen("playing");
  };

  const toMenu = () => {
    releaseControls();
    gameRef.current = createGame(gameRef.current.width, true);
    effectsRef.current = [];
    setBanner(null);
    setScreen("menu");
  };

  const pause = useCallback(() => {
    releaseControls();
    setScreen((s) => (s === "playing" ? "paused" : s));
  }, []);

  const resume = () => {
    unlockSound();
    setScreen("playing");
  };

  // Main loop: advance the game, react to what happened, draw.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    let frame = 0;
    let last = performance.now();
    let hudTimer = 0;
    let shownHud = "";
    let stale = true;
    // On slow devices the picture gets a little softer so the game stays smooth.
    let quality = 1;
    const pace = { frames: 0, time: 0, before: 0, settled: false };
    let view = { left: 0, width: 600 };

    const resize = () => {
      const area = Math.max(1, canvas.clientWidth * canvas.clientHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / area)) * quality;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      const width = (canvas.width / canvas.height) * HEIGHT;
      const river = Math.min(width - 36, 680);
      view = { left: (width - river) / 2, width };
      scaleRef.current = canvas.clientHeight / HEIGHT;
      resizeGame(gameRef.current, river);
      setSpriteScale(canvas.height / HEIGHT);
      stale = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const showBanner = (title: string, text: string, color: string) =>
      setBanner({ id: ++bannerId.current, title, text, color });

    const handleEvents = (game: Game) => {
      for (const event of game.events) {
        if (live.current.sound) sounds[event.type]();
        const effect = (x: number, y: number, color: string, text?: string) =>
          effectsRef.current.push({ x, y, color, text, age: 0, life: text ? 0.8 : 0.6 });
        switch (event.type) {
          case "lantern":
            effect(event.x, event.y, "#ffd98a", `+${event.points}`);
            break;
          case "power-spawn":
            showBanner(`${POWERS[event.kind].name} on the water`, POWERS[event.kind].description, POWERS[event.kind].color);
            break;
          case "power":
            effect(event.x, event.y, POWERS[event.kind].color);
            effect(event.x, event.y, POWERS[event.kind].color, POWERS[event.kind].name);
            break;
          case "blocked":
            effect(event.x, event.y, POWERS.shield.color);
            effect(event.x, event.y, POWERS.shield.color, "Blocked");
            break;
          case "hit":
            effect(event.x, event.y, "#ff6b57");
            break;
          case "over":
            setPoints(game.score);
            setSavings((total) => total + game.score);
            // Mention only the boats this game brought within reach.
            setAffordable(
              SKIN_IDS.filter((id) => {
                const before = live.current.savings;
                return !live.current.owned.includes(id) && SKINS[id].price > before && SKINS[id].price <= before + game.score;
              }),
            );
            if (game.score > live.current.best) {
              setBest(game.score);
              setNewBest(true);
            }
            setBanner(null);
            setScreen("over");
            break;
        }
      }
      game.events = [];
    };

    const watchPace = (dt: number) => {
      pace.frames++;
      pace.time += dt;
      if (pace.settled || pace.frames < 90) return;
      const average = pace.time / pace.frames;
      pace.frames = pace.time = 0;
      if (pace.before && average > pace.before * 0.9) {
        // Fewer pixels did not help, so the limit is elsewhere: put them back.
        quality /= 0.75;
        pace.settled = true;
        resize();
      } else if (average > 1 / 48 && quality > 0.5) {
        pace.before = average;
        quality *= 0.75;
        resize();
      } else {
        pace.before = 0;
      }
    };

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      const current = live.current.screen;
      // Behind a menu the river can draw at half the rate, and while paused it need not redraw at all.
      if (current !== "playing") {
        pace.frames = pace.time = 0;
        if (time - last < 30) return;
      }
      const dt = Math.min((time - last) / 1000, 0.25);
      last = time;
      const game = gameRef.current;
      if (current === "playing") watchPace(dt);
      if (current !== "paused") {
        step(game, inputRef.current, dt);
        handleEvents(game);
        for (const effect of effectsRef.current) effect.age += dt;
        effectsRef.current = effectsRef.current.filter((e) => e.age < e.life);
      }
      hudTimer += dt;
      if (hudTimer > 0.1 && !game.ambient) {
        hudTimer = 0;
        const next = snapshot(game);
        const key = JSON.stringify(next);
        if (key !== shownHud) setHud(next);
        shownHud = key;
      }
      if (current === "paused" && !stale) return;
      stale = current !== "paused";
      const scale = canvas.height / HEIGHT;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(ctx, game, effectsRef.current, view.left, view.width, live.current.skin, time / 1000);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [setBest, setPoints, setSavings]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 3200);
    return () => clearTimeout(timer);
  }, [banner]);

  useEffect(() => {
    const steer = () => {
      let dx = 0;
      for (const code of keysRef.current) dx += KEYS[code];
      inputRef.current.dx = Math.sign(dx);
    };
    const onDown = (event: KeyboardEvent) => {
      const { screen: current } = live.current;
      if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat) {
        if (current === "playing") pause();
        else if (current === "paused") setScreen("playing");
        else if (current === "help" || current === "shop" || current === "boats") setScreen("menu");
      }
      const carried = POWER_KINDS[Number(/^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1]) - 1];
      if (current === "playing" && carried && !event.repeat) spendPower(gameRef.current, carried);
      if (current !== "playing" || !KEYS[event.code]) return;
      event.preventDefault();
      keysRef.current.add(event.code);
      inputRef.current.targetX = null;
      steer();
    };
    const onUp = (event: KeyboardEvent) => {
      if (keysRef.current.delete(event.code)) steer();
    };
    const onHidden = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [pause]);

  // Dragging moves the boat by the same amount, so a finger never covers it.
  const onPointerDown = (event: PointerEvent) => {
    if (screen !== "playing" || dragRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: event.pointerId, x: event.clientX };
    inputRef.current.targetX = gameRef.current.boat.x;
  };
  const onPointerMove = (event: PointerEvent) => {
    const drag = dragRef.current;
    const { targetX } = inputRef.current;
    if (!drag || drag.id !== event.pointerId || targetX === null) return;
    const wanted = targetX + (event.clientX - drag.x) / scaleRef.current;
    inputRef.current.targetX = Math.min(Math.max(wanted, 0), gameRef.current.width);
    drag.x = event.clientX;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (dragRef.current?.id !== event.pointerId) return;
    dragRef.current = null;
    inputRef.current.targetX = null;
  };

  const inRun = screen === "playing" || screen === "paused";
  const running = (["magnet", "slow", "double"] as const).filter((kind) => hud.active[kind] > 0);

  return (
    <main className="relative h-dvh w-full select-none overflow-hidden bg-[#0b2b3a] text-white antialiased">
      <canvas
        ref={canvasRef}
        aria-label="Lantern River game"
        className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      {inRun && (
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-3xl items-start justify-between gap-3 p-3 sm:p-4">
          <div className="rounded-xl bg-[#061c26]/80 px-4 py-2.5">
            <div data-testid="score" className="text-2xl font-bold leading-none tabular-nums">{hud.score}</div>
            <div className="mt-2 flex gap-1" role="img" aria-label={`${hud.lives} of ${MAX_LIVES} lives left`}>
              {Array.from({ length: MAX_LIVES }, (_, i) => (
                <Heart key={i} className={cn("h-4 w-4", i < hud.lives ? "fill-[#ff6b57] text-[#ff6b57]" : "text-white/30")} />
              ))}
            </div>
          </div>

          <button onClick={pause} aria-label="Pause" className="pointer-events-auto rounded-xl bg-[#061c26]/80 p-3.5 outline-none hover:bg-[#0e3444] focus-visible:ring-2 focus-visible:ring-white">
            <Pause className="h-5 w-5" />
          </button>
        </div>
      )}

      {inRun && (hud.shield || running.length > 0) && (
        <ul aria-label="Active powers" className="pointer-events-none absolute left-3 top-24 space-y-2 lg:bottom-4 lg:left-4 lg:top-auto">
          {hud.shield && (
            <li className="flex items-center gap-2 rounded-xl bg-[#061c26]/80 p-1.5 pr-3 text-sm font-semibold">
              <PowerIcon kind="shield" /> Ready
            </li>
          )}
          {running.map((kind) => (
            <li key={kind} className="flex items-center gap-2 rounded-xl bg-[#061c26]/80 p-1.5 pr-3 text-sm font-semibold tabular-nums">
              <PowerIcon kind={kind} />
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20">
                <span className="block h-full rounded-full" style={{ width: `${(hud.active[kind] / POWERS[kind].duration) * 100}%`, background: POWERS[kind].color }} />
              </span>
              {Math.ceil(hud.active[kind])}s
            </li>
          ))}
        </ul>
      )}

      {inRun && POWER_KINDS.some((kind) => hud.stock[kind] > 0) && (
        <div role="group" aria-label="Carried powers" className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center gap-2 lg:bottom-4 lg:right-4 lg:justify-end">
          {POWER_KINDS.map((kind, index) => {
            if (!hud.stock[kind]) return null;
            const busy = kind === "shield" ? hud.shield : hud.active[kind] > 0;
            return (
              <button
                key={kind}
                aria-label={`Use ${POWERS[kind].name}, ${hud.stock[kind]} left`}
                aria-disabled={busy}
                // Pointer down also works for a second finger while the first one steers.
                onPointerDown={() => spendPower(gameRef.current, kind)}
                onClick={(event) => event.detail === 0 && spendPower(gameRef.current, kind)}
                className={cn("pointer-events-auto flex touch-none items-center gap-2 rounded-xl bg-[#061c26]/85 p-2 pr-3 font-bold tabular-nums outline-none hover:bg-[#0e3444] focus-visible:ring-2 focus-visible:ring-white", busy && "opacity-45")}
              >
                <PowerIcon kind={kind} />
                <span>×{hud.stock[kind]}</span>
                <kbd className="hidden rounded bg-white/15 px-1.5 font-sans text-xs leading-5 lg:block">{index + 1}</kbd>
              </button>
            );
          })}
        </div>
      )}

      {inRun && banner && (
        <div key={banner.id} role="status" className="pointer-events-none absolute inset-x-0 top-3 flex animate-[menu-in_0.25s_ease-out] justify-center pl-28 pr-[4.5rem] lg:bottom-6 lg:top-auto lg:px-4">
          <div className="rounded-xl bg-[#061c26]/90 px-3 py-2 text-center lg:px-5 lg:py-3">
            <p className="text-sm font-bold lg:text-lg" style={{ color: banner.color }}>{banner.title}</p>
            <p className="text-xs text-white/85 lg:text-sm">{banner.text}</p>
          </div>
        </div>
      )}

      {screen !== "playing" && (
        <div className="absolute inset-0 flex overflow-y-auto bg-[#04161f]/65 p-4">
          <section className={cn("m-auto w-full rounded-2xl bg-[#07212c] p-5 sm:p-8", screen === "boats" ? "max-w-md sm:max-w-3xl" : "max-w-md")}>
            {screen === "menu" && (
              <>
                <h1 className="font-serif text-5xl font-semibold leading-none tracking-tight text-[#ffd591]">Lantern River</h1>
                <p className="mt-4 text-white/85">Steer your boat through the night, gather the floating lanterns, and grab the power that drifts past every {POWER_INTERVAL} seconds.</p>
                {best > 0 && <p className="mt-3 font-semibold text-[#ffd591]">Best score: {best}</p>}
                <div className="mt-6 space-y-2.5">
                  <PrimaryButton onClick={openShop}>Play</PrimaryButton>
                  <SecondaryButton onClick={openBoats}>Boats</SecondaryButton>
                  <SecondaryButton onClick={() => setScreen("help")}>How to play</SecondaryButton>
                  <SecondaryButton onClick={() => setSound(!sound)}>
                    <span className="flex items-center justify-center gap-2">
                      {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                      Sound {sound ? "on" : "off"}
                    </span>
                  </SecondaryButton>
                </div>
              </>
            )}

            {screen === "help" && (
              <>
                <h2 className="font-serif text-3xl font-semibold text-[#ffd591]">How to play</h2>
                <p className="mt-3 text-sm text-white/85">Steer left and right with the arrow keys or A and D, or drag sideways anywhere on the water. A new power floats past every {POWER_INTERVAL} seconds. Press P to pause. Three crashes end the trip.</p>
                <h3 className="mt-5 font-bold">Powers, one every {POWER_INTERVAL} seconds</h3>
                <ul className="mt-2 space-y-2">
                  {POWER_KINDS.map((kind) => (
                    <li key={kind} className="flex items-center gap-3 text-sm">
                      <PowerIcon kind={kind} />
                      <span><b>{POWERS[kind].name}.</b> <span className="text-white/80">{POWERS[kind].description}</span></span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-white/85">The points from your last game also buy powers before you start. Tap a power you carry to use it, or press its number.</p>
                <h3 className="mt-5 font-bold">Obstacles, by arrival time</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {STAGES.map((stage) => (
                    <li key={stage.kind} className="flex gap-3">
                      <span className="w-8 shrink-0 tabular-nums text-[#ff9b85]">{clock(stage.at)}</span>
                      <span><b>{stage.name}.</b> <span className="text-white/80">{stage.warning}</span></span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6"><PrimaryButton onClick={() => setScreen("menu")}>Back</PrimaryButton></div>
              </>
            )}

            {screen === "boats" && (
              <>
                <h2 className="font-serif text-3xl font-semibold text-[#ffd591]">Boats</h2>
                <p className="mt-1.5 text-white/85">Every point you score is also saved here for boats.</p>
                <p aria-live="polite" className="mb-3 mt-1 text-lg font-bold">
                  <span data-testid="savings" className="text-3xl tabular-nums text-[#ffd591]">{savings.toLocaleString("en-US")}</span> saved
                </p>
                <SkinPicker selected={skin} owned={owned} savings={savings} onSelect={setSkin} onBuy={buyBoat} />
                <div className="sticky -bottom-4 -mx-5 -mb-5 mt-1 rounded-b-2xl bg-[#07212c] px-5 pb-5 pt-3 sm:-mx-8 sm:-mb-8 sm:px-8 sm:pb-8">
                  <PrimaryButton onClick={() => setScreen("menu")}>Done</PrimaryButton>
                </div>
              </>
            )}

            {screen === "shop" && (
              <>
                <h2 className="font-serif text-3xl font-semibold text-[#ffd591]">Buy powers</h2>
                <p className="mt-2 text-white/85">
                  {points >= CHEAPEST ? "Spend the points from your last game, then use each power when you like." : `Powers cost ${CHEAPEST} points or more. Collect lanterns in this game to buy some for the next one.`}
                </p>
                <p aria-live="polite" className="mt-2 text-lg font-bold">
                  <span data-testid="points" className="text-3xl tabular-nums text-[#ffd591]">{left}</span> {left === 1 ? "point" : "points"} left
                </p>
                <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
                  {POWER_KINDS.map((kind) => {
                    const { name, description, price } = POWERS[kind];
                    const step = "flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 outline-none transition enabled:hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30";
                    return (
                      <li key={kind} className="flex items-center gap-3 py-2 sm:py-3">
                        <PowerIcon kind={kind} className="h-10 w-10" />
                        <div className="min-w-0 flex-1 text-sm leading-snug">
                          <p className="text-base font-bold">{name}</p>
                          <p className="text-white/75">{description}</p>
                          <p className="font-semibold text-[#ffd591]">{plural(price)}</p>
                        </div>
                        <div className="flex shrink-0 items-center">
                          <button onClick={() => changeCart(kind, -1)} disabled={!cart[kind]} aria-label={`Remove ${name}`} className={step}>
                            <Minus className="h-4 w-4" />
                          </button>
                          <span aria-label={`${cart[kind]} ${name}`} className="w-7 text-center font-bold tabular-nums">{cart[kind]}</span>
                          <button onClick={() => changeCart(kind, 1)} disabled={left < price || cart[kind] >= MAX_STOCK} aria-label={`Buy ${name}`} className={step}>
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2.5">
                  <SecondaryButton onClick={() => setScreen("menu")}>Back</SecondaryButton>
                  <PrimaryButton onClick={start}>Start</PrimaryButton>
                </div>
              </>
            )}

            {screen === "paused" && (
              <>
                <h2 className="font-serif text-4xl font-semibold text-[#ffd591]">Paused</h2>
                <div className="mt-6 space-y-2.5">
                  <PrimaryButton onClick={resume}>
                    <span className="flex items-center justify-center gap-2"><Play className="h-5 w-5 fill-current" /> Continue</span>
                  </PrimaryButton>
                  <SecondaryButton onClick={openShop}>Restart</SecondaryButton>
                  <SecondaryButton onClick={() => setSound(!sound)}>Sound {sound ? "on" : "off"}</SecondaryButton>
                  <SecondaryButton onClick={toMenu}>Main menu</SecondaryButton>
                </div>
              </>
            )}

            {screen === "over" && (
              <>
                <h2 className="font-serif text-4xl font-semibold text-[#ffd591]">{newBest ? "New best score" : "Your boat sank"}</h2>
                <p className="mt-4 text-6xl font-bold tabular-nums">{gameRef.current.score}</p>
                <p className="mt-2 text-white/85">
                  {gameRef.current.lanternCount} {gameRef.current.lanternCount === 1 ? "lantern" : "lanterns"} in {clock(Math.floor(gameRef.current.time))}
                  {!newBest && `. Best: ${best}`}
                </p>
                <p className="mt-2 text-white/85">Boat savings: {savings.toLocaleString("en-US")}</p>
                {affordable.length > 0 && (
                  <p className="mt-2 font-bold text-[#ffd591]">You can now buy: {affordable.map((id) => SKINS[id].name).join(", ")}</p>
                )}
                {points >= CHEAPEST && <p className="mt-2 text-white/85">Spend your {plural(points)} on powers before the next game.</p>}
                <div className="mt-6 space-y-2.5">
                  <PrimaryButton onClick={openShop}>Play again</PrimaryButton>
                  {affordable.length > 0 && <SecondaryButton onClick={openBoats}>See boats</SecondaryButton>}
                  <SecondaryButton onClick={toMenu}>Main menu</SecondaryButton>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
