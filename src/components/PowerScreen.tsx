import { Power } from "lucide-react";
import { useNow } from "../hooks";

type Props = {
  state: "sleep" | "off" | "restarting";
  onWake: () => void;
  onPowerOn: () => void;
};

export default function PowerScreen({ state, onWake, onPowerOn }: Props) {
  const now = useNow();

  if (state === "restarting") {
    return (
      <div role="status" className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-black text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <p className="text-sm text-white/70">Starting up…</p>
      </div>
    );
  }

  if (state === "off") {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black">
        <button autoFocus onClick={onPowerOn} className="flex flex-col items-center gap-3 rounded-2xl p-6 text-sm text-white/60 hover:text-white">
          <span className="rounded-full border border-current p-4">
            <Power className="h-6 w-6" />
          </span>
          Power on
        </button>
      </div>
    );
  }

  return (
    <button
      autoFocus
      onClick={onWake}
      onKeyDown={(event) => {
        if (event.repeat) return;
        event.preventDefault();
        onWake();
      }}
      className="fixed inset-0 flex w-full flex-col items-center justify-center gap-3 bg-black text-white outline-none"
    >
      <span className="text-6xl font-extralight tabular-nums">{now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
      <span className="text-sm text-white/50">Click or press any key to wake</span>
    </button>
  );
}
