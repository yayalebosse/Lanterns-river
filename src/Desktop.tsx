import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CalculatorApp, CalendarApp, ClockApp } from "./apps/Utilities";
import { Sketch, Terminal } from "./apps/Creative";
import { Notes, Tasks } from "./apps/Productivity";
import { DEFAULT_PINNED, getApp, type AppId } from "./apps/registry";
import SettingsApp from "./apps/SettingsApp";
import AppWindow, { type WindowState } from "./components/AppWindow";
import PowerScreen from "./components/PowerScreen";
import StartMenu, { type PowerAction, type RecentEntry } from "./components/StartMenu";
import Taskbar from "./components/Taskbar";
import { usePersistentState } from "./hooks";
import { ACCENTS, WALLPAPERS, type Theme } from "./theme";

type PowerState = "on" | "sleep" | "off" | "restarting";

const TASKBAR_HEIGHT = 56;

const topZ = (windows: WindowState[]) => Math.max(0, ...windows.map((w) => w.z)) + 1;

// Center new windows, cascading each one slightly so they don't fully overlap.
function initialPosition(id: AppId, index: number) {
  const app = getApp(id);
  const place = (space: number, size: number, step: number) =>
    Math.max(8, Math.min((space - size) / 2 + index * step, space - size - 8));
  return {
    x: place(window.innerWidth, app.width, 28),
    y: place(window.innerHeight - TASKBAR_HEIGHT, app.height, 24),
  };
}

export default function App() {
  const [theme, setTheme] = usePersistentState<Theme>("start-menu.theme", { wallpaper: "dusk", accent: "teal" });
  const [pinned, setPinned] = usePersistentState<AppId[]>("start-menu.pinned", DEFAULT_PINNED);
  const [menuOpen, setMenuOpen] = useState(true);
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [power, setPower] = useState<PowerState>("on");
  const startRef = useRef<HTMLButtonElement>(null);

  const activeId = windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0]?.id ?? null;

  const update = (id: AppId, changes: Partial<WindowState>) =>
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, ...changes } : w)));

  const focusWindow = (id: AppId) =>
    setWindows((list) => {
      const target = list.find((w) => w.id === id);
      if (!target || (!target.minimized && target.z === topZ(list) - 1)) return list;
      const z = topZ(list);
      return list.map((w) => (w.id === id ? { ...w, z, minimized: false } : w));
    });

  const launch = (id: AppId) => {
    setMenuOpen(false);
    setRecent((list) => [{ id, at: Date.now() }, ...list.filter((entry) => entry.id !== id)].slice(0, 4));
    setWindows((list) => {
      const z = topZ(list);
      if (list.some((w) => w.id === id)) return list.map((w) => (w.id === id ? { ...w, z, minimized: false } : w));
      return [...list, { id, z, minimized: false, ...initialPosition(id, list.length) }];
    });
  };

  const selectFromTaskbar = (id: AppId) => {
    if (id === activeId && !menuOpen) update(id, { minimized: true });
    else focusWindow(id);
    setMenuOpen(false);
  };

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    startRef.current?.focus();
  }, []);

  const togglePin = (id: AppId) =>
    setPinned((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  const handlePower = (action: PowerAction) => {
    setMenuOpen(false);
    if (action === "sleep") return setPower("sleep");
    setWindows([]);
    setPower(action === "restart" ? "restarting" : "off");
  };

  useEffect(() => {
    if (power !== "restarting") return;
    const timer = setTimeout(() => {
      setPower("on");
      setMenuOpen(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [power]);

  const renderApp = (id: AppId): ReactNode => {
    switch (id) {
      case "notes":
        return <Notes />;
      case "tasks":
        return <Tasks />;
      case "calculator":
        return <CalculatorApp />;
      case "calendar":
        return <CalendarApp />;
      case "clock":
        return <ClockApp />;
      case "sketch":
        return <Sketch />;
      case "terminal":
        return <Terminal onOpen={launch} />;
      case "settings":
        return <SettingsApp theme={theme} onChange={setTheme} onResetPins={() => setPinned(DEFAULT_PINNED)} />;
    }
  };

  return (
    <div
      className="h-dvh w-full overflow-hidden font-sans antialiased"
      style={{ "--accent": ACCENTS[theme.accent], background: WALLPAPERS[theme.wallpaper].background } as CSSProperties}
    >
      <div className="flex h-full flex-col" inert={power !== "on"}>
        <main className="relative min-h-0 flex-1 overflow-hidden">
          <h1 className="sr-only">Desktop</h1>
          {!menuOpen && !activeId && (
            <p className="absolute inset-x-0 top-1/2 px-6 text-center text-sm text-white/70">Press Start to open the menu</p>
          )}

          <div className="pointer-events-none absolute inset-0 isolate">
            {windows.map((win) => (
              <AppWindow
                key={win.id}
                app={getApp(win.id)}
                win={win}
                active={win.id === activeId}
                onFocus={() => focusWindow(win.id)}
                onClose={() => setWindows((list) => list.filter((w) => w.id !== win.id))}
                onMinimize={() => update(win.id, { minimized: true })}
                onMove={(x, y) => update(win.id, { x, y })}
              >
                {renderApp(win.id)}
              </AppWindow>
            ))}
          </div>

          {menuOpen && (
            <>
              <div className="absolute inset-0" onPointerDown={() => setMenuOpen(false)} aria-hidden />
              <StartMenu
                pinned={pinned}
                recent={recent}
                onLaunch={launch}
                onTogglePin={togglePin}
                onPower={handlePower}
                onClose={closeMenu}
              />
            </>
          )}
        </main>

        <Taskbar
          startRef={startRef}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((open) => !open)}
          openApps={windows.map((w) => w.id)}
          activeId={menuOpen ? null : activeId}
          onSelect={selectFromTaskbar}
        />
      </div>

      {power !== "on" && (
        <PowerScreen state={power} onWake={() => setPower("on")} onPowerOn={() => setPower("restarting")} />
      )}
    </div>
  );
}
