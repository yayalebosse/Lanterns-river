import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { useNow } from "../hooks";
import { cn } from "../utils/cn";

type Operator = "+" | "−" | "×" | "÷";

const KEYS = ["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];

const format = (n: number) => (Number.isFinite(n) ? String(parseFloat(n.toPrecision(12))) : "Error");

const compute = (a: number, b: number, op: Operator) => {
  if (op === "+") return a + b;
  if (op === "−") return a - b;
  if (op === "×") return a * b;
  return a / b;
};

export function CalculatorApp() {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<Operator | null>(null);
  const [fresh, setFresh] = useState(true);

  const reset = () => {
    setDisplay("0");
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const press = (key: string) => {
    if (key === "C") return reset();
    if (/\d/.test(key)) {
      if (fresh || display === "0") setDisplay(key);
      else if (display.length < 14) setDisplay(display + key);
      setFresh(false);
      return;
    }
    if (key === ".") {
      if (fresh) setDisplay("0.");
      else if (!display.includes(".")) setDisplay(display + ".");
      setFresh(false);
      return;
    }
    if (display === "Error") return;
    const value = Number(display);
    if (key === "±") return setDisplay(format(-value));
    if (key === "%") return setDisplay(format(value / 100));

    const pending = op !== null && stored !== null;
    const result = pending && (!fresh || key === "=") ? compute(stored, value, op) : value;
    setDisplay(format(result));
    setStored(key === "=" ? null : result);
    setOp(key === "=" ? null : (key as Operator));
    setFresh(true);
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 p-3">
      <output aria-live="polite" className="block truncate px-2 py-4 text-right text-4xl font-light tabular-nums text-white">
        {display}
      </output>
      <div className="grid flex-1 grid-cols-4 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            onClick={() => press(key)}
            className={cn(
              "min-h-10 rounded-xl text-lg font-medium transition active:scale-95",
              /[\d.]/.test(key) ? "bg-slate-700 text-white hover:bg-slate-600" : "bg-slate-800 text-slate-300 hover:bg-slate-700",
              ["÷", "×", "−", "+", "="].includes(key) && "bg-(--accent) text-white hover:bg-(--accent) hover:brightness-110",
              key === "0" && "col-span-2",
              op === key && fresh && "ring-2 ring-white",
            )}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CalendarApp() {
  const today = useNow(60000);
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const offset = cursor.getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  return (
    <div className="p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-900">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h3>
        <div className="flex gap-1">
          <button onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month" className="rounded-lg p-2 hover:bg-stone-100">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month" className="rounded-lg p-2 hover:bg-stone-100">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-sm">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
          <span key={day} className="py-1 text-xs font-semibold text-slate-400">{day}</span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => (
          <span key={i} className={cn("rounded-lg py-2 tabular-nums text-slate-700", isCurrentMonth && today.getDate() === i + 1 && "bg-(--accent) font-bold text-white")}>
            {i + 1}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ClockApp() {
  const [now, setNow] = useState(() => Date.now());
  const [watch, setWatch] = useState<{ base: number; since: number | null }>({ base: 0, since: null });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);

  const running = watch.since !== null;
  const elapsed = watch.base + (watch.since === null ? 0 : Math.max(0, now - watch.since));
  const minutes = String(Math.floor(elapsed / 60000)).padStart(2, "0");
  const seconds = String(Math.floor(elapsed / 1000) % 60).padStart(2, "0");
  const tenths = Math.floor(elapsed / 100) % 10;

  const toggle = () => {
    const time = Date.now();
    setNow(time);
    setWatch(watch.since === null ? { base: watch.base, since: time } : { base: watch.base + time - watch.since, since: null });
  };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-4 text-center">
      <p className="text-4xl font-light tabular-nums text-slate-900">{new Date(now).toLocaleTimeString()}</p>
      <div className="h-px w-24 bg-stone-200" />
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Stopwatch</p>
      <p className="text-3xl tabular-nums text-slate-800">
        {minutes}:{seconds}.{tenths}
      </p>
      <div className="flex gap-2">
        <button onClick={toggle} className="flex items-center gap-2 rounded-xl bg-(--accent) px-4 py-2 text-sm font-medium text-white">
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {running ? "Pause" : "Start"}
        </button>
        <button onClick={() => setWatch({ base: 0, since: null })} className="flex items-center gap-2 rounded-xl bg-stone-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-stone-200">
          <RotateCcw className="h-4 w-4" /> Reset
        </button>
      </div>
    </div>
  );
}
