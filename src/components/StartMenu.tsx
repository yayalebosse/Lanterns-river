import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowLeft, ChevronRight, Moon, Pin, PinOff, Power, RotateCw, Search, User, X } from "lucide-react";
import { APPS, getApp, type AppId } from "../apps/registry";
import { useNow } from "../hooks";
import { cn } from "../utils/cn";
import AppIcon from "./AppIcon";

export type PowerAction = "sleep" | "restart" | "off";
export type RecentEntry = { id: AppId; at: number };

type Props = {
  pinned: AppId[];
  recent: RecentEntry[];
  onLaunch: (id: AppId) => void;
  onTogglePin: (id: AppId) => void;
  onPower: (action: PowerAction) => void;
  onClose: () => void;
};

const RAIL_LINKS: AppId[] = ["notes", "calendar", "settings"];

const POWER_ITEMS = [
  { action: "sleep", label: "Sleep", icon: Moon },
  { action: "restart", label: "Restart", icon: RotateCw },
  { action: "off", label: "Shut down", icon: Power },
] as const;

const SORTED_APPS = [...APPS].sort((a, b) => a.name.localeCompare(b.name));

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-(--accent)";

function timeAgo(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

export default function StartMenu({ pinned, recent, onLaunch, onTogglePin, onPower, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"home" | "all">("home");
  const [selected, setSelected] = useState(0);
  const [powerOpen, setPowerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const now = useNow(30000);

  const term = query.trim().toLowerCase();
  const results = term
    ? APPS.filter((app) => `${app.name} ${app.keywords}`.toLowerCase().includes(term)).sort(
        (a, b) => Number(b.name.toLowerCase().startsWith(term)) - Number(a.name.toLowerCase().startsWith(term)),
      )
    : [];

  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const date = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  // Skip on touch screens so the on-screen keyboard doesn't cover the menu.
  const focusSearch = () => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  };

  const showView = (next: "home" | "all") => {
    setView(next);
    focusSearch();
  };

  useEffect(focusSearch, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (powerOpen) setPowerOpen(false);
        else if (query) setQuery("");
        else if (view === "all") setView("home");
        else onClose();
        return;
      }
      // Typing anywhere in the menu goes to the search box.
      const typing = event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (typing && !(event.target as HTMLElement).closest("input, textarea")) inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [powerOpen, query, view, onClose]);

  const onSearchKey = (event: ReactKeyboardEvent) => {
    if (!results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((i) => (i - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onLaunch(results[selected].id);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Start menu"
      onPointerDown={() => setPowerOpen(false)}
      className="absolute bottom-3 left-3 flex h-[580px] max-h-[calc(100%-1.5rem)] w-[620px] max-w-[calc(100%-1.5rem)] origin-bottom-left animate-[menu-in_0.22s_ease-out] overflow-hidden rounded-3xl bg-stone-50 shadow-2xl ring-1 ring-black/10"
    >
      <nav aria-label="Shortcuts" className="flex w-14 shrink-0 flex-col items-center gap-1.5 bg-slate-900 py-4 text-slate-400 sm:w-[72px]">
        <div title="Guest" aria-label="Signed in as Guest" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--accent) text-white">
          <User className="h-5 w-5" />
        </div>
        <div className="flex-1" />
        {RAIL_LINKS.map((id) => {
          const app = getApp(id);
          const Icon = app.icon;
          return (
            <button key={id} onClick={() => onLaunch(id)} aria-label={app.name} title={app.name} className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-white/10 hover:text-white", focusRing)}>
              <Icon className="h-5 w-5" />
            </button>
          );
        })}
        <div className="my-1 h-px w-8 shrink-0 bg-white/10" />
        <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
          <button
            onClick={() => setPowerOpen((open) => !open)}
            aria-label="Power"
            title="Power"
            aria-expanded={powerOpen}
            className={cn("flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-white/10 hover:text-white", powerOpen && "bg-white/10 text-white", focusRing)}
          >
            <Power className="h-5 w-5" />
          </button>
          {powerOpen && (
            <div className="absolute bottom-0 left-full z-10 ml-4 w-44 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-black/10">
              {POWER_ITEMS.map(({ action, label, icon: Icon }) => (
                <button key={action} onClick={() => onPower(action)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-stone-100", focusRing)}>
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-4 pt-5 sm:px-6 sm:pt-6">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--accent)">{date}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{greeting}</h2>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(0);
              }}
              onKeyDown={onSearchKey}
              placeholder="Search apps"
              aria-label="Search apps"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="start-results"
              aria-activedescendant={results.length ? `result-${results[selected].id}` : undefined}
              className="h-11 w-full rounded-xl border border-stone-200 bg-white pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-(--accent) focus:ring-3 focus:ring-(--accent)/15"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className={cn("absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700", focusRing)}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <div key={term ? "search" : view} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6">
          {term ? (
            results.length ? (
              <ul id="start-results" role="listbox" aria-label="Search results" className="space-y-1 pt-4">
                {results.map((app, index) => (
                  <li key={app.id} id={`result-${app.id}`} role="option" aria-selected={index === selected}>
                    <button
                      tabIndex={-1}
                      onClick={() => onLaunch(app.id)}
                      onPointerMove={() => setSelected(index)}
                      className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left", index === selected && "bg-white shadow-sm ring-1 ring-stone-200")}
                    >
                      <AppIcon app={app} className="h-10 w-10 rounded-xl" iconClassName="h-5 w-5" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-900">{app.name}</span>
                        <span className="block truncate text-xs text-slate-500">{app.description}</span>
                      </span>
                      {index === selected && <kbd className="hidden rounded-md bg-stone-100 px-2 py-1 text-[11px] text-slate-500 sm:block">Enter ↵</kbd>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">No apps match “{query.trim()}”.</p>
            )
          ) : view === "home" ? (
            <>
              <div className="flex items-center justify-between pb-2 pt-4">
                <h3 className="text-sm font-semibold text-slate-900">Pinned</h3>
                <button onClick={() => showView("all")} className={cn("flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-stone-200/60", focusRing)}>
                  All apps <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {pinned.length ? (
                <div className="grid grid-cols-3 gap-1">
                  {pinned.map((id) => {
                    const app = getApp(id);
                    return (
                      <div key={id} className="group relative">
                        <button onClick={() => onLaunch(id)} className={cn("flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-3 transition hover:bg-white hover:shadow-sm", focusRing)}>
                          <AppIcon app={app} className="transition group-hover:-translate-y-0.5" />
                          <span className="max-w-full truncate text-xs font-medium text-slate-700">{app.name}</span>
                        </button>
                        <button
                          onClick={() => onTogglePin(id)}
                          aria-label={`Unpin ${app.name}`}
                          title="Unpin"
                          className={cn("invisible absolute right-1 top-1 rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 hover:text-slate-800 group-focus-within:visible group-hover:visible", focusRing)}
                        >
                          <PinOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-stone-300 p-4 text-center text-sm text-slate-500">Nothing pinned. Open All apps to pin one.</p>
              )}

              <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-900">Recent</h3>
              {recent.length ? (
                <ul className="grid gap-1 sm:grid-cols-2">
                  {recent.map(({ id, at }) => {
                    const app = getApp(id);
                    return (
                      <li key={id}>
                        <button onClick={() => onLaunch(id)} className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white hover:shadow-sm", focusRing)}>
                          <AppIcon app={app} className="h-8 w-8 rounded-lg" iconClassName="h-4 w-4" />
                          <span>
                            <span className="block text-xs font-medium text-slate-900">{app.name}</span>
                            <span className="block text-[11px] text-slate-500">{timeAgo(at, now.getTime())}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">Apps you open will show up here.</p>
              )}
            </>
          ) : (
            <>
              <div className="sticky top-0 z-10 flex items-center justify-between bg-stone-50 pb-2 pt-4">
                <h3 className="text-sm font-semibold text-slate-900">All apps</h3>
                <button onClick={() => showView("home")} className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-stone-200/60", focusRing)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
              </div>
              <ul>
                {SORTED_APPS.map((app, index) => {
                  const letter = app.name[0];
                  const isPinned = pinned.includes(app.id);
                  return (
                    <li key={app.id}>
                      {letter !== SORTED_APPS[index - 1]?.name[0] && <p className="px-2 pb-1 pt-3 text-xs font-bold text-(--accent)">{letter}</p>}
                      <div className="flex items-center gap-1 rounded-xl pr-1 hover:bg-white hover:shadow-sm">
                        <button onClick={() => onLaunch(app.id)} className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left", focusRing)}>
                          <AppIcon app={app} className="h-8 w-8 rounded-lg" iconClassName="h-4 w-4" />
                          <span className="text-sm text-slate-800">{app.name}</span>
                        </button>
                        <button
                          onClick={() => onTogglePin(app.id)}
                          aria-pressed={isPinned}
                          aria-label={`Pin ${app.name}`}
                          title={isPinned ? "Unpin" : "Pin"}
                          className={cn("rounded-lg p-2", isPinned ? "text-(--accent)" : "text-slate-300 hover:text-slate-600", focusRing)}
                        >
                          <Pin className={cn("h-4 w-4", isPinned && "fill-current")} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
