import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { cn } from "../utils/cn";
import { APPS, type AppId } from "./registry";

const COLORS = [
  { name: "Ink", value: "#0f172a" },
  { name: "Red", value: "#e11d48" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#059669" },
  { name: "Yellow", value: "#f59e0b" },
];

type Point = { x: number; y: number };

export function Sketch() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<Point | null>(null);
  const [color, setColor] = useState(COLORS[0].value);

  const toPoint = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const draw = (from: Point, to: Point) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const stop = () => {
    last.current = null;
  };

  return (
    <div className="p-3">
      <div className="mb-2 flex items-center gap-2">
        {COLORS.map((c) => (
          <button
            key={c.value}
            onClick={() => setColor(c.value)}
            aria-label={c.name}
            aria-pressed={color === c.value}
            style={{ background: c.value }}
            className={cn("h-6 w-6 rounded-full", color === c.value && "ring-2 ring-slate-400 ring-offset-2")}
          />
        ))}
        <button
          onClick={() => {
            const canvas = canvasRef.current;
            canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
          }}
          className="ml-auto rounded-lg bg-stone-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-stone-200"
        >
          Clear
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={380}
        aria-label="Drawing canvas"
        className="w-full cursor-crosshair touch-none rounded-xl bg-white ring-1 ring-stone-200"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const point = toPoint(e);
          last.current = point;
          draw(point, { x: point.x + 0.1, y: point.y });
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const point = toPoint(e);
          draw(last.current, point);
          last.current = point;
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
      />
    </div>
  );
}

export function Terminal({ onOpen }: { onOpen: (id: AppId) => void }) {
  const [lines, setLines] = useState<string[]>(['Type "help" to see commands.']);
  const [command, setCommand] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lines]);

  const run = (event: FormEvent) => {
    event.preventDefault();
    const [name, ...rest] = command.trim().split(/\s+/);
    const arg = rest.join(" ");
    setCommand("");
    if (name === "clear") return setLines([]);

    let output = "";
    if (name === "help") output = "help · apps · open <app> · date · echo <text> · clear";
    else if (name === "apps") output = APPS.map((app) => app.id).join("  ");
    else if (name === "date") output = new Date().toString();
    else if (name === "echo") output = arg;
    else if (name === "open") {
      const app = APPS.find((a) => a.id === arg.toLowerCase());
      output = app ? `Opening ${app.name}…` : `No app called "${arg}". Try "apps".`;
      if (app) onOpen(app.id);
    } else if (name) output = `${name}: command not found`;

    setLines((list) => [...list, `$ ${command}`, ...(output ? [output] : [])]);
  };

  return (
    <div ref={scrollRef} onClick={() => inputRef.current?.focus()} className="h-full overflow-auto bg-zinc-950 p-3 font-mono text-xs leading-5 text-emerald-300">
      {lines.map((line, i) => (
        <p key={i} className="whitespace-pre-wrap break-words">{line}</p>
      ))}
      <form onSubmit={run} className="flex gap-2">
        <span>$</span>
        <input ref={inputRef} value={command} onChange={(e) => setCommand(e.target.value)} aria-label="Command" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent text-white outline-none" />
      </form>
    </div>
  );
}
