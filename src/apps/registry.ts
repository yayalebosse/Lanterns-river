import {
  Brush,
  Calculator,
  CalendarDays,
  Clock3,
  ListChecks,
  NotebookPen,
  Settings,
  SquareTerminal,
  type LucideIcon,
} from "lucide-react";

export type AppId =
  | "notes"
  | "tasks"
  | "calculator"
  | "calendar"
  | "clock"
  | "sketch"
  | "terminal"
  | "settings";

export type AppMeta = {
  id: AppId;
  name: string;
  description: string;
  keywords: string;
  icon: LucideIcon;
  color: string;
  width: number;
  height: number;
};

export const APPS: AppMeta[] = [
  { id: "notes", name: "Notes", description: "Jot down ideas", keywords: "text write memo", icon: NotebookPen, color: "from-amber-400 to-orange-500", width: 420, height: 360 },
  { id: "tasks", name: "Tasks", description: "Keep a to-do list", keywords: "todo checklist", icon: ListChecks, color: "from-emerald-400 to-emerald-600", width: 380, height: 420 },
  { id: "calculator", name: "Calculator", description: "Quick sums", keywords: "math numbers", icon: Calculator, color: "from-slate-500 to-slate-700", width: 300, height: 440 },
  { id: "calendar", name: "Calendar", description: "Browse the months", keywords: "date schedule", icon: CalendarDays, color: "from-rose-400 to-rose-600", width: 380, height: 390 },
  { id: "clock", name: "Clock", description: "Time and stopwatch", keywords: "timer watch", icon: Clock3, color: "from-sky-400 to-blue-600", width: 340, height: 340 },
  { id: "sketch", name: "Sketch", description: "Draw and doodle", keywords: "paint canvas art", icon: Brush, color: "from-fuchsia-400 to-purple-600", width: 520, height: 420 },
  { id: "terminal", name: "Terminal", description: "Type commands", keywords: "console shell", icon: SquareTerminal, color: "from-zinc-700 to-zinc-950", width: 500, height: 340 },
  { id: "settings", name: "Settings", description: "Wallpaper and colors", keywords: "preferences theme personalize", icon: Settings, color: "from-stone-400 to-stone-600", width: 420, height: 380 },
];

export const getApp = (id: AppId) => APPS.find((app) => app.id === id)!;

export const DEFAULT_PINNED: AppId[] = ["notes", "tasks", "calculator", "calendar", "clock", "sketch"];
