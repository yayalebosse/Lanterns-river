import { Check } from "lucide-react";
import { ACCENTS, WALLPAPERS, type Theme } from "../theme";
import { cn } from "../utils/cn";

type Props = {
  theme: Theme;
  onChange: (theme: Theme) => void;
  onResetPins: () => void;
};

export default function SettingsApp({ theme, onChange, onResetPins }: Props) {
  return (
    <div className="space-y-5 p-4">
      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Wallpaper</h3>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(WALLPAPERS) as Theme["wallpaper"][]).map((key) => (
            <button key={key} onClick={() => onChange({ ...theme, wallpaper: key })} aria-pressed={theme.wallpaper === key} className="text-xs text-slate-600">
              <span style={{ background: WALLPAPERS[key].background }} className={cn("mb-1 block h-16 rounded-xl", theme.wallpaper === key && "ring-2 ring-(--accent) ring-offset-2")} />
              {WALLPAPERS[key].name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Accent color</h3>
        <div className="flex gap-3">
          {(Object.keys(ACCENTS) as Theme["accent"][]).map((key) => (
            <button
              key={key}
              onClick={() => onChange({ ...theme, accent: key })}
              aria-label={key}
              aria-pressed={theme.accent === key}
              style={{ background: ACCENTS[key] }}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white"
            >
              {theme.accent === key && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Start menu</h3>
        <button onClick={onResetPins} className="rounded-xl bg-stone-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-stone-200">
          Reset pinned apps
        </button>
      </section>
    </div>
  );
}
