export const WALLPAPERS = {
  dusk: {
    name: "Dusk",
    background:
      "radial-gradient(90% 70% at 85% 100%, #f4a27e 0%, transparent 60%), radial-gradient(80% 80% at 10% 0%, #1d3557 0%, transparent 70%), linear-gradient(160deg, #101a33 0%, #3d315b 55%, #a4586c 100%)",
  },
  lagoon: {
    name: "Lagoon",
    background:
      "radial-gradient(80% 70% at 80% 20%, #5eead4 0%, transparent 55%), radial-gradient(90% 90% at 0% 100%, #0369a1 0%, transparent 65%), linear-gradient(140deg, #082f49 0%, #0f766e 100%)",
  },
  forest: {
    name: "Forest",
    background:
      "radial-gradient(70% 60% at 20% 90%, #a3b18a 0%, transparent 60%), radial-gradient(80% 80% at 100% 0%, #344e41 0%, transparent 70%), linear-gradient(200deg, #14241c 0%, #3a5a40 100%)",
  },
};

export const ACCENTS = {
  teal: "#0f766e",
  indigo: "#4f46e5",
  rose: "#be123c",
  amber: "#b45309",
};

export type Theme = {
  wallpaper: keyof typeof WALLPAPERS;
  accent: keyof typeof ACCENTS;
};
