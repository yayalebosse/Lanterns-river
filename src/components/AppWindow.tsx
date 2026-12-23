import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { Minus, X } from "lucide-react";
import type { AppMeta } from "../apps/registry";
import { cn } from "../utils/cn";
import AppIcon from "./AppIcon";

export type WindowState = {
  id: AppMeta["id"];
  x: number;
  y: number;
  z: number;
  minimized: boolean;
};

type Props = {
  app: AppMeta;
  win: WindowState;
  active: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onMove: (x: number, y: number) => void;
  children: ReactNode;
};

export default function AppWindow({ app, win, active, onFocus, onClose, onMinimize, onMove, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  // Move keyboard focus into a window when it is opened or brought forward.
  useEffect(() => {
    if (active && !ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
  }, [active, win.z]);

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    drag.current = { dx: event.clientX - win.x, dy: event.clientY - win.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const node = ref.current;
    if (!drag.current || !node?.parentElement) return;
    const bounds = node.parentElement.getBoundingClientRect();
    const x = Math.min(Math.max(event.clientX - drag.current.dx, 100 - node.offsetWidth), bounds.width - 60);
    const y = Math.min(Math.max(event.clientY - drag.current.dy, 0), bounds.height - 44);
    onMove(x, y);
  };

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={app.name}
      onPointerDown={onFocus}
      style={{ left: win.x, top: win.y, width: app.width, height: app.height, zIndex: win.z }}
      className={cn(
        "pointer-events-auto absolute flex max-h-[calc(100%-1rem)] max-w-[calc(100%-1rem)] animate-[window-in_0.18s_ease-out] flex-col overflow-hidden rounded-2xl bg-white outline-none ring-1 ring-black/10",
        "max-sm:top-2! max-sm:right-2! max-sm:bottom-2! max-sm:left-2! max-sm:h-auto! max-sm:w-auto!",
        active ? "shadow-2xl" : "shadow-lg",
        win.minimized && "hidden",
      )}
    >
      <header
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cn("flex h-11 shrink-0 cursor-grab touch-none select-none items-center gap-2 border-b border-stone-200 pl-3 pr-2 active:cursor-grabbing", active ? "bg-stone-100" : "bg-stone-50")}
      >
        <AppIcon app={app} className="h-6 w-6 rounded-md" iconClassName="h-3.5 w-3.5" />
        <h2 className="flex-1 truncate text-sm font-semibold text-slate-800">{app.name}</h2>
        <button onClick={onMinimize} aria-label={`Minimize ${app.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-200">
          <Minus className="h-4 w-4" />
        </button>
        <button onClick={onClose} aria-label={`Close ${app.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-600 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
}
