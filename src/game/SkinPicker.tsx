import { useEffect, useRef, useState } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "../utils/cn";
import { glow } from "./canvas";
import { RARITY_COLORS, SKIN_IDS, SKINS, type SkinId } from "./skins";

type Preview = { canvas: HTMLCanvasElement; id: SkinId; visible: boolean };

// One shared loop animates every preview, and skips those scrolled out of view.
const previews = new Set<Preview>();
let frame = 0;
let last = 0;

function animatePreviews(time: number) {
  frame = requestAnimationFrame(animatePreviews);
  if (time - last < 30) return;
  last = time;
  const now = time / 1000;
  const motion = {
    now,
    turn: Math.cos(now * 1.6) * 0.5,
    path: (distance: number) => Math.sin(now * 1.6 - distance * 0.03) * Math.min(1, distance / 60) * 9,
  };
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  for (const { canvas, id, visible } of previews) {
    if (!visible) continue;
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d")!;
    // 180 units tall leaves room for the longest boat and part of its wake.
    const scale = height / 180;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, width / 2, height * 0.44);
    glow(ctx, 0, 0, 80, SKINS[id].light, 0.4);
    ctx.save();
    SKINS[id].wake(ctx, motion);
    ctx.rotate(motion.turn * 0.1);
    SKINS[id].draw(ctx, motion);
    ctx.restore();
  }
}

function SkinPreview({ id, className }: { id: SkinId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const preview: Preview = { canvas: ref.current!, id, visible: true };
    const observer = new IntersectionObserver(([entry]) => {
      preview.visible = entry.isIntersecting;
    });
    observer.observe(preview.canvas);
    previews.add(preview);
    if (previews.size === 1) frame = requestAnimationFrame(animatePreviews);
    return () => {
      observer.disconnect();
      previews.delete(preview);
      if (!previews.size) cancelAnimationFrame(frame);
    };
  }, [id]);

  return <canvas ref={ref} aria-hidden className={className} />;
}

type Props = {
  selected: SkinId;
  owned: SkinId[];
  savings: number;
  onSelect: (id: SkinId) => void;
  onBuy: (id: SkinId) => void;
};

export default function SkinPicker({ selected, owned, savings, onSelect, onBuy }: Props) {
  // Buying takes a second tap, so a stray one never spends your savings.
  const [confirming, setConfirming] = useState<SkinId | null>(null);

  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {SKIN_IDS.map((id) => {
        const { name, rarity, price } = SKINS[id];
        const mine = owned.includes(id);
        const affordable = savings >= price;
        const legendary = rarity === "Legendary";
        const active = id === selected;
        const press = () => {
          if (mine) onSelect(id);
          else if (confirming === id) onBuy(id);
          setConfirming(mine || confirming === id ? null : id);
        };
        return (
          <li key={id} className={cn(legendary && "col-span-2")}>
            <button
              onClick={press}
              disabled={!mine && !affordable}
              aria-pressed={active}
              className={cn(
                "relative flex h-full w-full flex-col overflow-hidden rounded-xl bg-[#0d3b49] text-left outline-none ring-inset transition enabled:hover:bg-[#124b5c] focus-visible:ring-4 focus-visible:ring-white/70",
                legendary && "flex-row items-center bg-[#2a1650] enabled:hover:bg-[#351c64]",
                id === "phoenix" && "bg-[#4a1712] enabled:hover:bg-[#5e2018]",
                active && "ring-3 ring-[#ffb454]",
              )}
            >
              <SkinPreview id={id} className={cn("block shrink-0", legendary ? "h-44 w-1/2" : "h-32 w-full", !mine && !affordable && "opacity-60")} />
              <span className={cn("block px-3 pb-2.5", legendary && "flex-1 py-3 pl-1")}>
                <span className={cn("block font-bold leading-tight", legendary && "text-2xl")}>{name}</span>
                <span className="block text-sm font-semibold" style={{ color: RARITY_COLORS[rarity] }}>{rarity}</span>
                {mine ? (
                  <span className="mt-1 block text-sm text-white/85">{active ? "In use" : "Yours"}</span>
                ) : confirming === id ? (
                  <span className="mt-1 inline-block rounded-md bg-[#ffb454] px-2 text-sm font-bold leading-6 text-[#2b1405]">Tap to buy</span>
                ) : (
                  <span className="mt-1 flex items-center gap-1.5 text-sm font-semibold tabular-nums text-white/90">
                    {!affordable && <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                    {price.toLocaleString("en-US")} points
                  </span>
                )}
              </span>
              {active && (
                <span className="absolute right-2.5 top-2.5 rounded-full bg-[#ffb454] p-1 text-[#2b1405]">
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
