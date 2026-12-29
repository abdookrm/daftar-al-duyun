import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#ecfdf5",
    card: "#ffffff",
    ink: "#052e2b",
    accent: "#047857",
    success: "#15803d",
    warning: "#b45309",
    danger: "#dc2626",
    info: "#2563eb",
    chart: ["#047857", "#0f766e", "#b45309", "#2563eb", "#7c3aed", "#dc2626"],
  },
  dark: {
    bg: "#041c17",
    card: "#0b2b23",
    ink: "#d1fae5",
    accent: "#34d399",
    success: "#34d399",
    warning: "#fbbf24",
    danger: "#f87171",
    info: "#60a5fa",
    chart: ["#6ee7b7", "#34d399", "#fbbf24", "#60a5fa", "#a78bfa", "#f87171"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
