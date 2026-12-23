import type { Ref } from "react";
import { LayoutGrid } from "lucide-react";
import { getApp, type AppId } from "../apps/registry";
import { useNow } from "../hooks";
import { cn } from "../utils/cn";
import AppIcon from "./AppIcon";

type Props = {
  startRef: Ref<HTMLButtonElement>;
  menuOpen: boolean;
  onToggleMenu: () => void;
  openApps: AppId[];
  activeId: AppId | null;
  onSelect: (id: AppId) => void;
};

export default function Taskbar({ startRef, menuOpen, onToggleMenu, openApps, activeId, onSelect }: Props) {
  const now = useNow();

  return (
    <footer className="flex h-14 shrink-0 items-center gap-2 border-t border-white/10 bg-slate-950/80 px-3 text-white backdrop-blur-xl">
      <button
        ref={startRef}
        onClick={onToggleMenu}
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        className={cn(
          "flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-white",
          menuOpen ? "bg-(--accent)" : "bg-white/10 hover:bg-white/20",
        )}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden />
        Start
      </button>
      <div className="h-6 w-px shrink-0 bg-white/15" />
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        {openApps.map((id) => {
          const app = getApp(id);
          const active = id === activeId;
          return (
            <button
              key={id}
              onClick={() => onSelect(id)}
              aria-label={app.name}
              aria-pressed={active}
              title={app.name}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-xl border-b-2 px-2.5 text-xs font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-white",
                active ? "border-white bg-white/15" : "border-transparent hover:bg-white/10",
              )}
            >
              <AppIcon app={app} className="h-6 w-6 rounded-md" iconClassName="h-3.5 w-3.5" />
              <span className="hidden md:inline">{app.name}</span>
            </button>
          );
        })}
      </div>
      <div className="shrink-0 text-right text-xs leading-tight">
        <div className="font-semibold">{now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</div>
        <div className="text-white/60">{now.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
      </div>
    </footer>
  );
}
